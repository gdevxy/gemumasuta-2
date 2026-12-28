import * as Radix from '@radix-ui/react-dialog'
import { type KeyboardEvent, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Book, Id } from '@/api/contract'
import { Icon } from '@/ui'
import { useScreenWidth } from '@/ui/room'
import { recall, remember } from '../remembered'
import { type Place, Reader } from './Reader'
import { BringFromPage } from './BringFromPage'
import { PinPage } from './PinPage'

const WIDTH_KEY = 'book-width'
const USUAL = 0.42
const NARROWEST = 360
/** What the story keeps in any case. */
const FOR_THE_STORY = 460
const STEP = 32
/** Below this, a book and a story side by side would both be too small to read. */
const SIDE_BY_SIDE = 960

interface Props {
  book: Book
  start: Place
  /** Covers what is already covering the story. */
  over: boolean
  campaignId: Id
  onWidth: (width: number) => void
  onPage: (page: number) => void
  onClose: () => void
}

/** Beside the story where there is room for both, otherwise over it, with one tap back. */
export default function BesideReader({ over, ...props }: Props) {
  const screen = useScreenWidth()
  return over || screen < SIDE_BY_SIDE ? <Covering {...props} /> : <Beside {...props} screen={screen} />
}

type InnerProps = Omit<Props, 'over'>

const FullPage = ({ book, page, words }: { book: Book; page: number; words: string }) => (
  <a href={`/books/${book.id}?${new URLSearchParams({ page: String(page), ...(words && { q: words }) })}`} target="_blank" rel="noreferrer" aria-label="Open on a page of its own, in a new window" title="Open on a page of its own"
    className="inline-grid size-11 shrink-0 place-items-center rounded-control text-mute transition-colors hover:bg-soft hover:text-ink"><Icon name="outside" /></a>
)

function Beside({ book, start, campaignId, onWidth, onPage, onClose, screen }: InnerProps & { screen: number }) {
  const [share, setShare] = useState(() => recall(WIDTH_KEY, USUAL))
  const widest = screen - FOR_THE_STORY
  const width = Math.round(Math.min(widest, Math.max(NARROWEST, share * screen)))
  useLayoutEffect(() => { onWidth(width) }, [width, onWidth])
  useLayoutEffect(() => () => onWidth(0), [onWidth])

  const [first] = useState(start)
  const change = (pixels: number) => {
    const next = Math.min(widest, Math.max(NARROWEST, pixels)) / screen
    setShare(next)
    remember(WIDTH_KEY, next)
  }
  return (
    <aside aria-label="Your book" data-beside-story className="fixed right-0 bottom-(--music-bar) z-15 top-(--story-bar) animate-[slide-in_.25s_cubic-bezier(.2,.8,.2,1)] border-l border-line shadow-[-18px_0_50px_-20px_rgb(0_0_0/.5)]" style={{ width }}>
      <Edge width={width} widest={widest} screen={screen} onChange={change} />
      <Reader book={book} start={first} onPage={onPage} onClose={onClose} takesFocus
        actions={({ page, title, printed }) => <><BringFromPage book={book} page={page} printed={printed} /><PinPage campaignId={campaignId} bookId={book.id} page={page} title={title} /><FullPage book={book} page={page} words={first.words} /></>} />
    </aside>
  )
}

const Edge = ({ width, widest, screen, onChange }: { width: number; widest: number; screen: number; onChange: (width: number) => void }) => {
  const held = useRef(false)
  const press = (event: KeyboardEvent) => {
    const step = { ArrowLeft: STEP, ArrowRight: -STEP }[event.key]
    if (step === undefined) return
    event.preventDefault()
    onChange(width + step)
  }
  return (
    <div role="separator" aria-orientation="vertical" aria-label="Width of the book" tabIndex={0} aria-valuenow={width} aria-valuemin={NARROWEST} aria-valuemax={widest} onKeyDown={press}
      onPointerDown={(event: PointerEvent) => { held.current = true; event.currentTarget.setPointerCapture(event.pointerId); event.preventDefault() }}
      onPointerMove={(event) => { if (held.current) onChange(screen - event.clientX) }}
      onPointerUp={() => { held.current = false }} onPointerCancel={() => { held.current = false }}
      className="group/edge absolute inset-y-0 -left-2.5 z-3 grid w-5 cursor-col-resize touch-none place-items-center outline-none">
      <span className="h-14 w-1.5 rounded-full bg-line transition-colors group-hover/edge:bg-mute group-focus-visible/edge:bg-(--focus) group-focus-visible/edge:outline-3 group-focus-visible/edge:outline-offset-2 group-focus-visible/edge:outline-(--focus)" />
    </div>
  )
}

/** The way back of the browser and of the phone leads out of the book, not out of the story. */
function useWayBack(onClose: () => void) {
  const navigate = useNavigate()
  const { pathname, search, hash, state } = useLocation()
  const inBook = Boolean((state as { inBook?: boolean } | null)?.inBook)
  const entered = useRef(false)
  const asked = useRef(false)
  useEffect(() => {
    if (inBook) entered.current = true
    else if (entered.current) onClose()
    else if (!asked.current) {
      asked.current = true
      void navigate({ pathname, search, hash }, { state: { ...(state as object | null), inBook: true }, preventScrollReset: true })
    }
  }, [inBook, navigate, pathname, search, hash, state, onClose])
  return () => (inBook ? void navigate(-1) : onClose())
}

function Covering({ book, start, campaignId, onPage, onClose }: InnerProps) {
  const [first] = useState(start)
  const leave = useWayBack(onClose)
  return (
    <Radix.Root open onOpenChange={(open) => { if (!open) leave() }}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-50 bg-sheet" />
        <Radix.Content aria-describedby={undefined} data-beside-story data-book-covers onOpenAutoFocus={(event) => event.preventDefault()} onCloseAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => event.preventDefault()} onInteractOutside={(event) => event.preventDefault()} className="fixed inset-0 z-50 animate-[fade_.15s] outline-none">
          <Radix.Title className="sr-only">{book.title}</Radix.Title>
          <Reader book={book} start={first} onPage={onPage} onLeave={leave} takesFocus
            lead={<button type="button" onClick={leave} className="-ml-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control pr-3 pl-1.5 font-bold hover:bg-soft"><Icon name="back" />Back</button>}
            actions={({ page, title, printed }) => <><BringFromPage book={book} page={page} printed={printed} /><PinPage campaignId={campaignId} bookId={book.id} page={page} title={title} /></>} />
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
