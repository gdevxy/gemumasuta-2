import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useContents } from '@/api/books'
import type { Book } from '@/api/contract'
import { classes, ErrorNote, Icon, IconButton } from '@/ui'
import { useKeptInTab } from '@/ui/useKeptInTab'
import { recall, remember } from '../remembered'
import { Contents } from './Contents'
import { chaptersAt, numberingOf } from './numbering'
import { Pages, type PagesHandle } from './Pages'
import { SearchInside } from './SearchInside'
import { type Panel, Toolbar } from './Toolbar'
import { useKeptPlace } from './useKeptPlace'
import { useOpenBook } from './useOpenBook'
import { useShape } from './useShape'
import { nextZoom } from './layout'
import './reader.css'

/** `page` is null to go on where the GM stopped. */
export interface Place { page: number | null; words: string; title: string | null }

/** `title` is what the page is about, `printed` the number on the paper. */
export interface OpenPage { page: number; title: string; printed: string | null }

interface Props {
  book: Book
  start: Place
  /** Told whenever another page is read. */
  onPage?: (page: number) => void
  /** Shows a button that closes the book. */
  onClose?: () => void
  /** What Escape does when there is no such button. */
  onLeave?: () => void
  /** Before the title, such as a way back. */
  lead?: ReactNode
  /** After the title. */
  actions?: (open: OpenPage) => ReactNode
  heading?: 'h1' | 'h2'
  /** Takes the keyboard when it opens. */
  takesFocus?: boolean
}

/** Nobody asked for the focus to move, so nothing is drawn around it before the first key. */
const QUIETLY = { preventScroll: true, focusVisible: false } as FocusOptions
const TWO_PAGES = 900
const PANEL_BESIDE = 820
const TWO_KEY = 'book-two-pages'

function useWidth() {
  const element = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (!element.current) return
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width))
    observer.observe(element.current)
    return () => observer.disconnect()
  }, [])
  return [element, width] as const
}

/** The real pages of a book, and everything to find the right one. */
export function Reader({ book, start, onPage, onClose, onLeave = onClose, lead, actions, heading: Heading = 'h2', takesFocus = false }: Props) {
  const stopped = Math.min(book.pages, Math.max(1, book.place))
  const [first] = useState(Math.min(book.pages, start.page ?? stopped))
  const [page, setPage] = useState(first)
  const [words, setWords] = useState(start.words)
  const [back, setBack] = useState(start.page !== null && stopped > 1 && stopped !== first ? { page: stopped, stopped: true } : null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [typed, setTyped] = useState('')
  const [zoom, setZoom] = useKeptInTab('book-zoom', 1)
  const [wantsTwo, setWantsTwo] = useState(() => recall(TWO_KEY, false))
  const [element, width] = useWidth()
  const pages = useRef<PagesHandle>(null)

  const { open, error, waiting, retry } = useOpenBook(book)
  const shape = useShape(book)
  const contents = useContents(book.id)
  const chapters = useMemo(() => contents.data ?? [], [contents.data])
  const count = open?.pages ?? book.pages
  const numbering = useMemo(() => numberingOf(count, open?.labels ?? null, chapters), [count, open, chapters])
  const called = (one: number) => { const name = numbering.nameOf(one).toLowerCase(); return name === 'cover' ? 'the cover' : name }
  const place = useKeptPlace(book.id, start.page !== null)
  const here = chaptersAt(chapters, page).at(-1)
  const about = (page === first && start.title) || here?.title
  const title = about || book.title

  const isRoomy = width >= PANEL_BESIDE
  const canShowTwo = width >= TWO_PAGES
  const two = canShowTwo && wantsTwo
  const coversPages = panel !== null && !isRoomy

  const { read, look } = place
  const turned = useCallback((next: number) => {
    setPage(next)
    onPage?.(next)
    read(next)
  }, [onPage, read])

  const jump = (next: number) => {
    if (next !== page) setBack({ page, stopped: false })
    pages.current?.goTo(next)
    if (!isRoomy) closePanel()
  }
  const lookAt = (next: number, marked: string) => {
    look()
    setWords(marked)
    jump(next)
  }
  const goBack = () => {
    if (!back) return
    pages.current?.goTo(back.page)
    setBack(back.stopped ? null : { page, stopped: false })
  }
  const chooseTwo = (next: boolean) => {
    setWantsTwo(next)
    remember(TWO_KEY, next)
  }
  const focusPages = useCallback(() => element.current?.querySelector<HTMLElement>('[data-book-pages]')?.focus(QUIETLY), [element])
  const closePanel = () => {
    setPanel(null)
    requestAnimationFrame(focusPages)
  }

  useEffect(() => { if (takesFocus) focusPages() }, [takesFocus, focusPages])

  const press = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey) return
    const typing = event.target instanceof HTMLInputElement
    if (event.key === 'Escape' && panel) {
      setPanel(null)
      element.current?.querySelector<HTMLElement>(`[data-panel=${panel}]`)?.focus()
    } else if (event.key === 'Escape' && onLeave) onLeave()
    else if (typing || event.ctrlKey || event.metaKey) return
    else if (event.key === '+' || event.key === '=') setZoom(nextZoom(zoom, 1))
    else if (event.key === '-') setZoom(nextZoom(zoom, -1))
    else if (event.key === '0') setZoom(1)
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div ref={element} onKeyDown={press} className="flex h-full min-h-0 flex-col bg-sheet text-ink">
      <header className="flex min-h-14 shrink-0 items-center gap-1 border-b border-line py-1 pr-1.5 pl-3 sm:pl-4">
        {lead}
        <div className="min-w-0 flex-1 leading-tight">
          <Heading className="truncate font-bold"><span lang={book.language ?? undefined}>{book.title}</span></Heading>
          <p className="truncate text-[15px] text-mute empty:hidden" lang={book.language ?? undefined}>{about}</p>
        </div>
        {actions?.({ page, title, printed: numbering.printedOn(page) })}
        {onClose && <IconButton icon="close" label="Close the book" onClick={onClose} />}
      </header>
      {(words !== '' || back || waiting) && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-2 border-b border-line bg-soft pr-1.5 pl-3 text-[15.5px] sm:pl-4">
          {waiting && <p role="status" className="flex min-h-11 basis-full items-center gap-2 font-semibold text-warn"><Icon name="alert" size={19} />No connection. The pages come as soon as it is back.</p>}
          {words !== '' && (
            <p className="flex min-h-11 min-w-0 items-center gap-1">
              <span className="truncate"><span className="text-mute">Marked: </span><b>{words}</b></span>
              <IconButton icon="close" label="Stop marking" onClick={() => setWords('')} className="[&_svg]:size-4.5" />
            </p>
          )}
          {back && (
            <button type="button" onClick={goBack} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-control px-2.5 font-bold hover:bg-soft-strong">
              <Icon name="undo" size={18} />{back.stopped ? `You stopped on ${called(back.page)}` : `Back to ${called(back.page)}`}
            </button>
          )}
        </div>
      )}
      <div className="relative flex min-h-0 flex-1">
        {panel && (
          <section aria-label={panel === 'contents' ? 'Contents' : 'Search in this book'}
            className={classes('overflow-y-auto overscroll-contain bg-sheet pt-3', isRoomy ? 'w-[340px] shrink-0 border-r border-line' : 'absolute inset-0 z-2 animate-[fade_.15s]')}>
            {panel === 'contents'
              ? <Contents book={book} page={page} onGo={jump} />
              : <SearchInside book={book} typed={typed} onType={setTyped} page={page} onGo={lookAt} />}
          </section>
        )}
        <div inert={coversPages} className="flex min-w-0 flex-1 flex-col">
          {error
            ? <div className="grid flex-1 place-content-center p-5"><ErrorNote error={error} title="This book didn't open" onRetry={retry} /></div>
            : <Pages ref={pages} bookId={book.id} title={book.title} open={open} count={count} shape={shape} first={first} zoom={zoom} two={two} words={words} nameOf={numbering.nameOf} onPage={turned} onZoom={setZoom} />}
        </div>
      </div>
      <Toolbar page={page} pages={count} numbering={numbering} panel={panel} onPanel={setPanel} onPage={jump} onTurn={(direction) => pages.current?.turn(direction)}
        zoom={zoom} onZoom={setZoom} two={canShowTwo ? wantsTwo : null} onTwo={chooseTwo} />
    </div>
  )
}
