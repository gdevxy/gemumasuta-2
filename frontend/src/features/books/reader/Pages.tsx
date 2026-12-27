import { type KeyboardEvent, type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Id, Mark } from '@/api/contract'
import { scrollMotion } from '@/features/play/motion'
import { type Anchor, anchorAt, layoutOf, PAD, rowAt, type Scroll, scrollFor, type Size, withinZoom } from './layout'
import { PageView } from './PageView'
import type { OpenBook } from './pdf'

const READING_HEIGHT = 0.35
/** Words above this height are seen from the top of their page, which is calmer than starting in the middle. */
const IN_SIGHT = 0.7
const SAME = 0.002

export interface PagesHandle { goTo: (page: number) => void; turn: (direction: 1 | -1) => void }

interface Props {
  ref: Ref<PagesHandle>
  bookId: Id
  title: string
  open: OpenBook | null
  count: number
  /** The shape of a page before the first one is known. */
  shape: Size
  first: number
  zoom: number
  two: boolean
  words: string
  nameOf: (page: number) => string
  onPage: (page: number) => void
  onZoom: (zoom: number) => void
}

const PATIENCE = 8_000
const LONGEST_TURN = 1_000
const lookingOn = (page: number, words: string) => (words === '' ? null : { page, until: Date.now() + PATIENCE })

const differs = (one: Size, other: Size) => Math.abs(one.width / other.width - 1) > SAME || Math.abs(one.height / other.height - 1) > SAME

const atTop = (page: number): Anchor => ({ page, x: 0.5, y: 0, atX: 0, atY: PAD })

/** All pages below each other. Only those near the screen are drawn, and what is being read never moves by itself. */
export function Pages({ ref, bookId, title, open, count, shape, first, zoom, two, words, nameOf, onPage, onZoom }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState<Size>({ width: 0, height: 0 })
  const [shapes, learn] = useShapes(shape)
  const [near, setNear] = useState<[number, number]>([0, -1])
  const anchor = useRef<Anchor>(atTop(first))
  const looksForMarks = useRef<{ page: number; until: number } | null>(null)
  const reported = useRef(first)
  /** The page that is still scrolling into place. */
  const turning = useRef<{ page: number; until: number } | null>(null)
  const turningTo = () => (turning.current && Date.now() < turning.current.until ? turning.current.page : null)

  const layout = useMemo(() => layoutOf({ count, sizeOf: (page) => shapes.odd.get(page) ?? shapes.usual, two, room, zoom }), [count, shapes, two, room, zoom])

  const look = useCallback((scroll: Scroll) => {
    if (room.height === 0) return
    const from = rowAt(layout, scroll.top)
    const to = rowAt(layout, scroll.top + room.height)
    setNear((now) => (now[0] === from - 1 && now[1] === to + 1 ? now : [from - 1, to + 1]))
  }, [layout, room.height])

  const settle = useCallback((next: Anchor, behavior: ScrollBehavior = 'instant') => {
    const element = frame.current
    if (!element || room.height === 0) return
    const centred = next.atX === 0 && next.x === 0.5 ? { ...next, atX: room.width / 2 } : next
    anchor.current = centred
    const scroll = scrollFor(layout, centred)
    const isThere = Math.abs(element.scrollTop - scroll.top) < 1 && Math.abs(element.scrollLeft - scroll.left) < 1
    if (!isThere) element.scrollTo?.({ ...scroll, behavior })
    if (behavior === 'instant') look(scroll)
  }, [layout, look, room])

  useLayoutEffect(() => {
    const element = frame.current
    if (!element) return
    const measure = () => setRoom({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const laidOut = useRef(two)
  useLayoutEffect(() => {
    if (laidOut.current !== two) anchor.current = atTop(reported.current)
    laidOut.current = two
    const page = turningTo()
    settle(page === null ? anchor.current : atTop(page))
  }, [settle, two])

  const follow = () => {
    const element = frame.current
    if (!element) return
    const scroll = { left: element.scrollLeft, top: element.scrollTop }
    anchor.current = anchorAt(layout, scroll, room.width * (two ? 0.3 : 0.5), room.height * READING_HEIGHT)
    look(scroll)
    const { page } = anchor.current
    if (page === reported.current) return
    reported.current = page
    onPage(page)
  }

  const showMarks = useCallback((page: number, marks: Mark[]) => {
    const [mark] = marks
    if (looksForMarks.current?.page !== page) return
    const inTime = Date.now() < looksForMarks.current.until
    looksForMarks.current = null
    if (!inTime) return
    const place = layout.rows.flatMap(({ pages }) => pages).find((one) => one.page === page)
    const isInSight = mark && place && place.width <= room.width && (mark.y + mark.height) * place.height < room.height * IN_SIGHT
    if (mark && !isInSight) settle({ page, x: mark.x + mark.width / 2, y: mark.y, atX: room.width / 2, atY: room.height * READING_HEIGHT })
  }, [layout, room, settle])

  const goTo = (page: number) => {
    looksForMarks.current = lookingOn(page, words)
    turning.current = null
    reported.current = page
    settle(atTop(page))
    onPage(page)
  }
  const turn = (direction: 1 | -1) => {
    const under = turningTo()
    const at = under === null ? rowAt(layout, (frame.current?.scrollTop ?? 0) + PAD + 1) : layout.rows.findIndex(({ pages }) => pages.some(({ page }) => page === under))
    const row = layout.rows[at]
    const partlyRead = under === null && direction < 0 && row && (frame.current?.scrollTop ?? 0) > row.top + PAD
    const next = layout.rows[partlyRead ? at : at + direction]?.pages[0]?.page
    if (next === undefined) return
    turning.current = { page: next, until: Date.now() + LONGEST_TURN }
    settle(atTop(next), scrollMotion())
  }
  useImperativeHandle(ref, () => ({ goTo, turn }))

  useEffect(() => {
    looksForMarks.current = lookingOn(reported.current, words)
  }, [words])

  const pinched = useRef<Anchor | null>(null)
  usePinch(frame, zoom, (next, x, y, begins) => {
    const element = frame.current
    if (!element) return
    if (begins || !pinched.current) pinched.current = anchorAt(layout, { left: element.scrollLeft, top: element.scrollTop }, x, y)
    turning.current = null
    anchor.current = { ...pinched.current, atX: x, atY: y }
    if (next === zoom) settle(anchor.current)
    else onZoom(next)
  })

  const press = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowRight' && !isWide(frame.current)) turn(1)
    else if (event.key === 'ArrowLeft' && !isWide(frame.current)) turn(-1)
    else return
    event.preventDefault()
  }
  const takeOver = () => {
    looksForMarks.current = null
    turning.current = null
  }

  return (
    <div ref={frame} role="region" aria-label={`Pages of ${title}`} tabIndex={0} data-book-pages onScroll={follow} onKeyDown={press} onWheel={takeOver} onPointerDown={takeOver}
      className="book-pages relative min-h-0 flex-1 overflow-auto overscroll-contain focus-visible:-outline-offset-3">
      <div className="relative" style={{ width: layout.width, height: layout.height }}>
        {room.width > 0 && layout.rows.map((row, index) => index >= near[0] && index <= near[1] && row.pages.map((place) => (
          <PageView key={place.page} bookId={bookId} open={open} place={place} top={row.top} name={nameOf(place.page)} words={words} onSize={learn} onMarks={showMarks} />
        )))}
      </div>
    </div>
  )
}

interface Shapes { usual: Size; odd: ReadonlyMap<number, Size> }

/** Nearly all pages of a book have one size. Only what differs moves anything, so that scrolling is not disturbed by every page that arrives. */
function useShapes(assumed: Size) {
  const known = useRef(new Map<number, Size>())
  const [shapes, setShapes] = useState<Shapes | null>(null)
  const learn = useCallback((page: number, size: Size) => {
    known.current.set(page, size)
    const all = known.current
    const usual = all.get(2) ?? size
    setShapes((now) => {
      const settled = now && (all.has(2) ? !differs(now.usual, usual) : true)
      if (settled && !differs(now.odd.get(page) ?? now.usual, size)) return now
      const base = settled ? now.usual : usual
      return { usual: base, odd: new Map([...all].filter(([, one]) => differs(base, one))) }
    })
  }, [])
  const fallback = useMemo(() => ({ usual: assumed, odd: NONE }), [assumed])
  return [shapes ?? fallback, learn] as const
}
const NONE: ReadonlyMap<number, Size> = new Map()

const isWide = (frame: HTMLElement | null) => frame !== null && frame.scrollWidth > frame.clientWidth + 1

const PAUSE = 300

/** Two fingers on a screen or a trackpad, or the wheel together with Ctrl. What was under them when it began stays there until it ends. */
function usePinch(frame: React.RefObject<HTMLElement | null>, zoom: number, onPinch: (zoom: number, x: number, y: number, begins: boolean) => void) {
  const now = useRef({ zoom, onPinch })
  useEffect(() => { now.current = { zoom, onPinch } })
  useEffect(() => {
    const element = frame.current
    if (!element) return
    let start: { distance: number; zoom: number } | null = null
    let begins = true
    let wheeled = { x: 0, y: 0, at: -PAUSE }
    const pinch = (next: number, [x, y]: readonly [number, number], isFirst: boolean) => {
      const zoom = withinZoom(next)
      now.current.onPinch(zoom, x, y, isFirst)
      now.current.zoom = zoom
    }
    const spread = ([one, other]: TouchList | never[]) => (one && other ? Math.hypot(one.clientX - other.clientX, one.clientY - other.clientY) : 0)
    const at = (x: number, y: number) => { const box = element.getBoundingClientRect(); return [x - box.left, y - box.top] as const }
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      const { clientX: x, clientY: y, timeStamp } = event
      const goesOn = x === wheeled.x && y === wheeled.y && timeStamp - wheeled.at < PAUSE
      wheeled = { x, y, at: timeStamp }
      pinch(now.current.zoom * Math.exp(-event.deltaY / 180), at(x, y), !goesOn)
    }
    const begin = (event: TouchEvent) => {
      begins = true
      start = event.touches.length === 2 ? { distance: spread(event.touches), zoom: now.current.zoom } : null
    }
    const move = (event: TouchEvent) => {
      const [one, other] = event.touches
      if (!start || !one || !other) return
      event.preventDefault()
      pinch(start.zoom * (spread(event.touches) / start.distance), at((one.clientX + other.clientX) / 2, (one.clientY + other.clientY) / 2), begins)
      begins = false
    }
    const end = () => { start = null }
    element.addEventListener('wheel', wheel, { passive: false })
    element.addEventListener('touchstart', begin, { passive: true })
    element.addEventListener('touchmove', move, { passive: false })
    element.addEventListener('touchend', end)
    return () => {
      element.removeEventListener('wheel', wheel)
      element.removeEventListener('touchstart', begin)
      element.removeEventListener('touchmove', move)
      element.removeEventListener('touchend', end)
    }
  }, [frame])
}
