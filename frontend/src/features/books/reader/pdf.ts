import { getDocument, GlobalWorkerOptions, PDFDataRangeTransport, type PDFDocumentProxy, RenderingCancelledException, TextLayer, version } from 'pdfjs-dist/legacy/build/pdf.mjs'
import rendererUrl from 'pdfjs-dist/legacy/build/pdf.renderer.min.mjs?url'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { fileUrl } from '@/api/books'
import { ApiError, isAbort, toError, unreachable } from '@/api/client'
import type { Id } from '@/api/contract'
import type { Size } from './layout'

GlobalWorkerOptions.workerSrc = workerUrl
GlobalWorkerOptions.rendererSrc = rendererUrl

/** Where vite.config.ts puts them. */
const FILES = `/assets/pdf-${version}/`

const PART = 256 * 1024
const LONGEST_WAIT = 10_000
/** More than this, and a phone shows nothing at all. */
const MOST_PIXELS = 16_000_000

interface Watcher {
  /** Whether the pages have to wait for the connection. */
  onWaiting: (waiting: boolean) => void
  onLost: (error: unknown) => void
}

/** Fetches only the parts of the file that a page needs, and does not give up when the connection does. */
class FileInParts extends PDFDataRangeTransport {
  private readonly stop = new AbortController()
  private waiting = 0

  constructor(private readonly bookId: Id, size: number, private readonly watcher: Watcher) {
    super(size, null)
  }

  override requestDataRange(begin: number, end: number) {
    this.fetchPart(begin, end).then((part) => this.onDataRange(begin, part), (error: unknown) => {
      if (!isAbort(error)) this.watcher.onLost(error)
    })
  }

  override abort() {
    this.stop.abort()
  }

  private async fetchPart(begin: number, end: number): Promise<Uint8Array> {
    for (let wait = 500; ; wait = Math.min(wait * 2, LONGEST_WAIT)) {
      try {
        return await this.ask(begin, end)
      } catch (error) {
        this.stop.signal.throwIfAborted()
        if (!(error instanceof ApiError) || (error.status !== 0 && error.status < 500)) throw error
        await this.untilWorthTrying(wait)
      }
    }
  }

  private async ask(begin: number, end: number) {
    const response = await fetch(fileUrl(this.bookId), { headers: { Range: `bytes=${begin}-${end - 1}` }, signal: this.stop.signal }).catch(() => { throw unreachable() })
    if (response.status !== 206) {
      void response.body?.cancel()
      throw response.ok ? new Error('The whole book was sent instead of a part of it') : await toError(new Response(null, { status: response.status }))
    }
    return new Uint8Array(await response.arrayBuffer().catch(() => { throw unreachable() }))
  }

  private async untilWorthTrying(wait: number) {
    if (this.waiting++ === 0) this.watcher.onWaiting(true)
    await new Promise<void>((resolve) => {
      const go = () => {
        clearTimeout(timer)
        window.removeEventListener('online', go)
        this.stop.signal.removeEventListener('abort', go)
        resolve()
      }
      const timer = setTimeout(go, wait)
      window.addEventListener('online', go)
      this.stop.signal.addEventListener('abort', go)
    })
    if (--this.waiting === 0) this.watcher.onWaiting(false)
    this.stop.signal.throwIfAborted()
  }
}

export interface DrawnPage { canvas: HTMLCanvasElement; size: Size }

export interface OpenBook {
  pages: number
  labels: string[] | null
  sizeOf: (page: number) => Promise<Size>
  draw: (page: number, width: number, signal: AbortSignal) => Promise<DrawnPage>
  /** Puts the words over the picture, so that they can be selected and read out. */
  write: (page: number, into: HTMLElement, signal: AbortSignal) => Promise<void>
  release: (page: number) => void
  close: () => void
}

const isCalledOff = (error: unknown) => error instanceof RenderingCancelledException

function pagesOf(book: PDFDocumentProxy) {
  const sizeOf = async (page: number): Promise<Size> => {
    const { width, height } = (await book.getPage(page)).getViewport({ scale: 1 })
    return { width, height }
  }

  const draw = async (page: number, width: number, signal: AbortSignal): Promise<DrawnPage> => {
    const proxy = await book.getPage(page)
    signal.throwIfAborted()
    const size = proxy.getViewport({ scale: 1 })
    const scale = width / size.width
    const density = Math.min(window.devicePixelRatio || 1, Math.sqrt(MOST_PIXELS / (width * size.height * scale)))
    const viewport = proxy.getViewport({ scale: scale * density })
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(viewport.width), height: Math.round(viewport.height) })
    const task = proxy.render({ canvas, viewport })
    const stop = () => task.cancel()
    signal.addEventListener('abort', stop)
    try {
      await task.promise
    } catch (error) {
      throw isCalledOff(error) ? new DOMException('Aborted', 'AbortError') : error
    } finally {
      signal.removeEventListener('abort', stop)
    }
    return { canvas, size: { width: size.width, height: size.height } }
  }

  const write = async (page: number, into: HTMLElement, signal: AbortSignal) => {
    const proxy = await book.getPage(page)
    signal.throwIfAborted()
    const layer = new TextLayer({ textContentSource: proxy.streamTextContent(), container: into, viewport: proxy.getViewport({ scale: 1 }) })
    signal.addEventListener('abort', () => layer.cancel())
    await layer.render()
  }

  const release = (page: number) => void book.getPage(page).then((proxy) => proxy.cleanup(), () => undefined)

  return { sizeOf, draw, write, release }
}

export async function openPdf(bookId: Id, size: number, watcher: Watcher, signal: AbortSignal): Promise<OpenBook> {
  const task = getDocument({
    range: new FileInParts(bookId, size, watcher), rangeChunkSize: PART, disableStream: true, disableAutoFetch: true, verbosity: 0,
    cMapUrl: `${FILES}cmaps/`, standardFontDataUrl: `${FILES}standard_fonts/`, iccUrl: `${FILES}iccs/`, wasmUrl: `${FILES}wasm/`,
  })
  const close = () => void task.destroy()
  signal.addEventListener('abort', close)
  const book = await task.promise
  const labels = await book.getPageLabels().catch(() => null)
  signal.throwIfAborted()
  return { pages: book.numPages, labels, ...pagesOf(book), close }
}
