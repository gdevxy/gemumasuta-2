import { ApiError, explain, hasStatus, isAbort, UNREACHABLE, type RequestOptions } from '@/api/client'
import type { Book, BookWords, ConflictReason, Id, NewBook, Upload } from '@/api/contract'
import { type Fingerprint, UnreadableFile } from './fingerprint'
import type { FileStore, KeptFile, Note } from './kept'

/**
 * `waiting` for the one before it. `reading` the file on this device. `sending`. `closing`: all of it is there and is looked at.
 * `offline`: goes on by itself. `paused` by the GM. `refused` for good. `file`: only the GM can bring the file again. `elsewhere`: another window sends it.
 */
export type Stage = 'waiting' | 'reading' | 'sending' | 'closing' | 'offline' | 'paused' | 'refused' | 'file' | 'elsewhere'

export interface Parcel {
  key: string
  words: BookWords
  size: number
  stage: Stage
  /** From 0 to 1. */
  progress: number
  secondsLeft: number | null
  /** Why it does not go on, in the GM's words. */
  why: string | null
}

export interface Backend {
  list: (options?: RequestOptions) => Promise<Upload[]>
  open: (book: NewBook, options?: RequestOptions) => Promise<Upload>
  piece: (uploadId: Id, number: number, piece: ArrayBuffer, options: { signal?: AbortSignal; onProgress?: (sent: number) => void }) => Promise<Upload>
  finish: (uploadId: Id, options?: RequestOptions) => Promise<Book>
  drop: (uploadId: Id, options?: RequestOptions) => Promise<unknown>
}

/** Makes sure that two windows never send the same book. Answers how to let go, or null when another window has it. */
export type Claim = (key: string, wait: boolean) => Promise<(() => void) | null>

interface Options {
  owner: string | null
  backend: Backend
  store: FileStore
  fingerprint: Fingerprint
  claim: Claim
  /** Without the book when only its place on the shelf tells that it arrived. */
  onArrived: (title: string, book: Book | null) => void
  firstRetry?: number
}

interface Load extends Parcel {
  file: File | null
  sha256: string | null
  /** The fingerprint was taken from this very file. */
  proven: boolean
  /** The server was asked to put it on the shelf. Its answer may have been lost. */
  closing: boolean
  since: number
  upload: Upload | null
  release: () => void
}

const LONGEST_RETRY = 30_000
const FIRST_RETRY = 1_000
const STALE_ANSWERS = 5
/** Far longer than the largest book takes. */
const LONGEST_CLOSING = 20 * 60_000
const SOONEST_ESTIMATE = 2_000

const RUNS: Stage[] = ['waiting', 'reading', 'sending', 'closing', 'offline']

const isTemporary = (error: unknown) => error instanceof ApiError && (error.status === UNREACHABLE || error.status === 429 || error.status >= 500)

const isConflict = (error: unknown, reason: ConflictReason) => error instanceof ApiError && error.reason === reason

export const bytesOf = ({ size, pieceSize }: Pick<Upload, 'size' | 'pieceSize'>, number: number) => Math.min(pieceSize, size - number * pieceSize)

const missingFrom = (upload: Upload) => upload.wanted.reduce((sum, number) => sum + bytesOf(upload, number), 0)

/** Brings books to the shelf one after the other, so that the first can be read as soon as possible. */
export class Sending {
  private readonly options: Options
  private loads: Load[] = []
  private view: Parcel[] = []
  private readonly listeners = new Set<() => void>()
  private readonly dropped = new Set<string>()
  private running: { key: string; stop: AbortController } | null = null
  private wake: (() => void) | null = null
  private begun: Promise<void> | null = null
  private closed = false
  private readonly firstRetry: number

  constructor(options: Options) {
    this.options = options
    this.firstRetry = options.firstRetry ?? FIRST_RETRY
  }

  readonly getState = () => this.view

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** Finds what an earlier visit left behind. */
  readonly begin = () => (this.begun ??= this.findOpenOnes())

  private async findOpenOnes() {
    const { store, backend, owner } = this.options
    const [kept, uploads] = await Promise.all([store.all(), backend.list().catch(() => [])])
    const mine = kept.filter((one) => one.owner === owner && !this.loads.some(({ key }) => key === one.key)).sort((one, other) => one.since - other.since)
    for (const one of mine) await this.takeUp(one, uploads.find(({ sha256 }) => sha256 === one.sha256) ?? null)
    const known = new Set(this.loads.map(({ sha256 }) => sha256))
    for (const upload of uploads.filter(({ sha256 }) => !known.has(sha256))) {
      const { game, title, kind, language, size, sha256 } = upload
      this.put({
        ...blank, key: upload.id, words: { game, title, kind, language }, size, sha256, upload, file: null,
        since: Date.parse(upload.since), stage: 'file', progress: 1 - missingFrom(upload) / size,
      })
    }
    void this.work()
  }

  private async takeUp(kept: KeptFile, upload: Upload | null) {
    const { key, words, file, sha256, paused, since, closing = false } = kept
    const release = await this.options.claim(key, false)
    const progress = upload ? 1 - missingFrom(upload) / upload.size : 0
    this.put({ ...blank, key, words, size: file.size, file, sha256, proven: sha256 !== null, closing, since, upload, progress, stage: release ? (paused ? 'paused' : 'waiting') : 'elsewhere', release: release ?? blank.release })
    if (!release) void this.waitForOtherWindow(key)
  }

  private async waitForOtherWindow(key: string) {
    const release = await this.options.claim(key, true)
    const left = (await this.options.store.all()).find((one) => one.key === key)
    if (this.closed || !left) {
      release?.()
      return this.take(key)
    }
    this.change(key, { stage: left.paused ? 'paused' : 'waiting', sha256: left.sha256, proven: left.sha256 !== null, closing: left.closing ?? false, release: release ?? blank.release })
    void this.work()
  }

  readonly add = async (books: { file: File; words: BookWords }[]) => {
    const added = books.map(({ file, words }, index) => ({ key: crypto.randomUUID(), file, words, size: file.size, since: Date.now() + index }))
    for (const one of added) this.put({ ...blank, ...one })
    for (const one of added) {
      const release = await this.options.claim(one.key, false)
      if (release) this.change(one.key, { release })
      await this.keep(one.key, one.file)
    }
    void this.work()
  }

  readonly pause = (key: string) => {
    const load = this.find(key)
    if (!load || !RUNS.includes(load.stage)) return
    this.change(key, { stage: 'paused', secondsLeft: null, why: null })
    this.note(key)
    this.interrupt(key)
  }

  readonly goOn = (key: string) => {
    const load = this.find(key)
    if (load?.stage === 'offline') return this.wake?.()
    if (this.dropped.has(key) || (load?.stage !== 'paused' && load?.stage !== 'refused')) return
    this.change(key, { stage: 'waiting', why: null })
    this.note(key)
    void this.work()
  }

  /** The file of a book whose sending was begun elsewhere, or that this browser has lost. */
  readonly bring = async (key: string, file: File) => {
    const load = this.find(key)
    if (load?.stage !== 'file') return
    if (file.size !== load.size) return this.change(key, { why: 'This is another file. Choose the one you started with.' })
    this.change(key, { file, proven: false, stage: 'waiting', why: null })
    const release = await this.options.claim(key, false)
    if (release) this.change(key, { release })
    void this.keep(key, file)
    void this.work()
  }

  /** Leaves the screen once this browser has forgotten it, so that it does not come back when the page closes right after. */
  readonly drop = async (key: string) => {
    const load = this.find(key)
    if (!load || this.dropped.has(key)) return
    this.dropped.add(key)
    this.change(key, { stage: 'paused', secondsLeft: null, why: null })
    this.interrupt(key)
    await this.options.store.forget(key)
    this.take(key)
    if (load.upload) await this.options.backend.drop(load.upload.id, { keepalive: true }).catch(() => undefined)
  }

  readonly online = () => this.wake?.()

  close() {
    this.closed = true
    this.running?.stop.abort()
    this.loads.forEach(({ release }) => release())
    this.loads = []
    this.publish()
  }

  private async work(): Promise<void> {
    if (this.running || this.closed) return
    const next = this.loads.find(({ stage }) => stage === 'waiting')
    if (!next) return
    const stop = new AbortController()
    this.running = { key: next.key, stop }
    try {
      const book = await this.bringToShelf(next.key, stop.signal)
      const { title } = book ?? this.need(next.key).words
      this.take(next.key)
      void this.options.store.forget(next.key)
      this.options.onArrived(title, book)
    } catch (error) {
      if (!isAbort(error) && !stop.signal.aborted) this.giveUp(next.key, error)
    } finally {
      this.running = null
    }
    return this.work()
  }

  /** Answers null when the book is on the shelf although nobody heard the server say so. */
  private async bringToShelf(key: string, signal: AbortSignal): Promise<Book | null> {
    const sha256 = await this.identify(key, signal)
    for (let attempt = 1; ; attempt++) {
      try {
        const upload = await this.open(key, sha256, signal)
        if (upload.wanted.length > 0) await this.sendPieces(key, upload, signal)
        return await this.finish(key, upload.id, signal)
      } catch (error) {
        if (isConflict(error, 'ALREADY_THERE')) {
          if (this.need(key).closing) return null
          throw new ApiError(409, 'This book is on your shelf already.')
        }
        const askAgain = isConflict(error, 'PIECES_MISSING') || hasStatus(error, 404)
        if (!askAgain || attempt === STALE_ANSWERS) throw error
      }
    }
  }

  private async open(key: string, sha256: string, signal: AbortSignal): Promise<Upload> {
    const { words, size, closing } = this.need(key)
    this.change(key, { stage: closing ? 'closing' : 'sending' })
    const upload = await this.untilAnswered(key, signal, () => this.options.backend.open({ ...words, size, sha256, mine: true }, { signal }))
    this.change(key, { upload, ...(upload.wanted.length > 0 && { stage: 'sending', closing: false }) })
    return upload
  }

  private async finish(key: string, uploadId: Id, signal: AbortSignal): Promise<Book> {
    this.change(key, { stage: 'closing', closing: true, progress: 1, secondsLeft: null })
    this.note(key)
    const began = Date.now()
    for (let wait = this.firstRetry; ; wait = Math.min(wait * 2, LONGEST_RETRY)) {
      try {
        return await this.untilAnswered(key, signal, () => this.options.backend.finish(uploadId, { signal }))
      } catch (error) {
        if (!isConflict(error, 'BEING_FINISHED')) throw error
        if (Date.now() - began > LONGEST_CLOSING) throw new ApiError(409, 'This takes longer than it should. Try again later.')
        await this.sleep(wait, signal)
      }
    }
  }

  private async identify(key: string, signal: AbortSignal): Promise<string> {
    const { file, sha256: known, proven, size } = this.need(key)
    if (!file) throw new UnreadableFile()
    if (known && proven) return known
    this.change(key, { stage: 'reading', progress: 0 })
    const sha256 = await this.options.fingerprint(file, { signal, onProgress: (read) => this.change(key, { progress: read / size }) })
    if (known && known !== sha256) throw new AnotherFile()
    this.change(key, { sha256, proven: true, progress: 0 })
    this.note(key)
    return sha256
  }

  private async sendPieces(key: string, first: Upload, signal: AbortSignal) {
    const { file } = this.need(key)
    if (!file) throw new UnreadableFile()
    const began = Date.now()
    const toSend = missingFrom(first)
    let upload = first
    for (let number = upload.wanted[0]; number !== undefined; number = upload.wanted[0]) {
      const at = number
      const missing = missingFrom(upload)
      const show = (sent: number) => {
        const left = Math.max(0, missing - sent)
        const waited = Date.now() - began
        const secondsLeft = waited > SOONEST_ESTIMATE && toSend > left ? Math.round((left * waited) / (toSend - left) / 1000) : null
        this.change(key, { progress: 1 - left / upload.size, secondsLeft })
      }
      show(0)
      const start = at * upload.pieceSize
      const piece = await file.slice(start, start + bytesOf(upload, at)).arrayBuffer().catch(() => { throw new UnreadableFile() })
      upload = await this.untilAnswered(key, signal, () => this.options.backend.piece(upload.id, at, piece, { signal, onProgress: show }))
      if (upload.wanted.includes(at)) throw new ApiError(500, 'This piece did not arrive. Try again in a moment.')
      this.change(key, { upload })
    }
  }

  /** A connection that is gone, or a server that restarts, is waited for. */
  private async untilAnswered<T>(key: string, signal: AbortSignal, ask: () => Promise<T>): Promise<T> {
    const { stage } = this.need(key)
    for (let wait = this.firstRetry; ; wait = Math.min(wait * 2, LONGEST_RETRY)) {
      try {
        const answer = await ask()
        signal.throwIfAborted()
        return answer
      } catch (error) {
        if (signal.aborted || !isTemporary(error)) throw error
        this.change(key, { stage: 'offline', why: explain(error), secondsLeft: null })
        await this.sleep(wait, signal)
        this.change(key, { stage, why: null })
      }
    }
  }

  private sleep(milliseconds: number, signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
      const done = () => {
        clearTimeout(timer)
        this.wake = null
        signal.removeEventListener('abort', done)
        if (signal.aborted) reject(new DOMException('Aborted', 'AbortError'))
        else resolve()
      }
      const timer = setTimeout(done, milliseconds)
      signal.addEventListener('abort', done)
      this.wake = done
    })
  }

  private giveUp(key: string, error: unknown) {
    if (error instanceof UnreadableFile) return this.change(key, { stage: 'file', file: null, secondsLeft: null, why: 'The file was moved or changed. Choose it again to go on.' })
    if (error instanceof AnotherFile) return this.change(key, { stage: 'file', file: null, progress: 0, secondsLeft: null, why: 'This is another file. Choose the one you started with.' })
    this.change(key, { stage: 'refused', secondsLeft: null, why: explain(error) })
  }

  private interrupt(key: string) {
    if (this.running?.key === key) this.running.stop.abort()
  }

  private find(key: string) {
    return this.loads.find((load) => load.key === key)
  }

  private need(key: string): Load {
    const load = this.find(key)
    if (!load) throw new DOMException('Aborted', 'AbortError')
    return load
  }

  private put(load: Load) {
    this.loads = [...this.loads, load]
    this.publish()
  }

  private take(key: string) {
    this.find(key)?.release()
    this.loads = this.loads.filter((load) => load.key !== key)
    this.publish()
  }

  private change(key: string, patch: Partial<Load>) {
    this.loads = this.loads.map((load) => (load.key === key ? { ...load, ...patch } : load))
    this.publish()
  }

  private noteOf({ key, words, sha256, stage, since, closing }: Load): Note {
    return { key, owner: this.options.owner, words, sha256, paused: stage === 'paused', since, closing }
  }

  private note(key: string) {
    const load = this.find(key)
    if (load) void this.options.store.note(this.noteOf(load))
  }

  private async keep(key: string, original: File) {
    const load = this.find(key)
    if (!load) return
    const file = await this.options.store.keep({ ...this.noteOf(load), file: original })
    if (!this.find(key) || this.dropped.has(key)) return this.options.store.forget(key)
    if (this.find(key)?.file === original) this.change(key, { file })
  }

  private publish() {
    this.view = this.loads.map(({ key, words, size, stage, progress, secondsLeft, why }) => ({ key, words, size, stage, progress, secondsLeft, why }))
    this.listeners.forEach((listener) => listener())
  }
}

class AnotherFile extends Error {}


const blank: Omit<Load, 'key' | 'words' | 'size'> = {
  file: null, sha256: null, proven: false, closing: false, since: 0, upload: null, stage: 'waiting', progress: 0, secondsLeft: null, why: null, release: () => undefined,
}
