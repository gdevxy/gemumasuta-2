import { lazy, type ReactNode, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useShelf } from '@/api/books'
import { useStory } from '@/app/story'
import { roomFor, takeRoom, useScreenWidth } from '@/ui/room'
import { useKeptInTab } from '@/ui/useKeptInTab'
import { type Asked, BooksContext, isLookUpKey, type Somebody } from './atHand'
import { answersFile, LookUp } from './lookup/LookUp'

const readerFile = () => import('./reader/BesideReader')
const BesideReader = lazy(readerFile)
const BringPerson = lazy(() => import('./bring/BringPerson'))

interface Opened extends Asked {
  /** Tells two openings of the same page apart. */
  at: number
}

const OPEN_DIALOG = '[role="dialog"][data-state="open"]'
const isCovered = () => document.querySelector(OPEN_DIALOG) !== null
const SOON = 1500

/** Keeps the books of a story within reach on all of its screens, and makes room for the one that is open. */
export function BooksBeside({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  const { campaign } = useStory().world
  const shelf = useShelf().data
  const available = Boolean(shelf)
  const [asking, setAsking] = useState<{ over: boolean } | null>(null)
  const [opened, setOpened] = useKeptInTab<Opened | null>(`book-beside-${campaign.id}`, null)
  /** Something else covers the story already, so the book has to cover that. */
  const [over, setOver] = useState(false)
  const [bringing, setBringing] = useState<Somebody | null>(null)
  const [width, setWidth] = useState(0)
  const screen = useScreenWidth()
  const opener = useRef<Element | null>(null)

  const lookUp = useCallback(() => {
    if (!document.activeElement?.closest('[data-beside-story]')) opener.current = document.activeElement
    setAsking({ over: isCovered() })
  }, [])
  const open = useCallback((asked: Asked, above = false) => {
    setOver(above)
    setOpened({ ...asked, at: Date.now() })
  }, [setOpened])
  const close = () => {
    setOpened(null)
    if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus({ preventScroll: true })
  }
  const books = useMemo(() => ({ available, lookUp, bring: setBringing, open: (asked: Asked) => { opener.current = document.activeElement; open(asked, isCovered()) } }), [available, lookUp, open])

  useEffect(() => {
    if (!available) return
    const press = (event: KeyboardEvent) => {
      if (!isLookUpKey(event) || event.repeat) return
      event.preventDefault()
      if (asking) setAsking(null)
      else lookUp()
    }
    const ahead = setTimeout(() => void answersFile(), SOON)
    window.addEventListener('keydown', press)
    return () => {
      clearTimeout(ahead)
      window.removeEventListener('keydown', press)
    }
  }, [available, asking, lookUp])

  const book = shelf?.books.find(({ id }) => id === opened?.bookId)
  const taken = book ? width : 0
  useLayoutEffect(() => takeRoom(taken), [taken])
  useLayoutEffect(() => () => takeRoom(0), [])

  return (
    <BooksContext value={books}>
      {bar}
      <div className="relative isolate flex flex-1 flex-col" {...(taken > 0 && { 'data-room': roomFor(screen - taken), style: { paddingRight: taken } })}>{children}</div>
      {opened && book && (
        <Suspense>
          <BesideReader key={opened.at} book={book} start={opened} over={over} campaignId={campaign.id} onWidth={setWidth} onClose={close}
            onPage={(page) => setOpened((now) => now && { ...now, page, title: now.page === page ? now.title : null })} />
        </Suspense>
      )}
      {asking && (
        <LookUp game={campaign.game} campaignId={campaign.id} onClose={() => setAsking(null)} onOpen={(asked) => {
          void readerFile()
          setAsking(null)
          open(asked, asking.over)
        }} onBring={(somebody) => {
          setAsking(null)
          setBringing(somebody)
        }} />
      )}
      {bringing && (
        <Suspense>
          <BringPerson somebody={bringing} onClose={() => setBringing(null)} onLeave={() => {
            setBringing(null)
            if (taken === 0) setOpened(null)
          }} />
        </Suspense>
      )}
    </BooksContext>
  )
}
