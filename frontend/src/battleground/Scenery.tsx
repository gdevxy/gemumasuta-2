import { type CSSProperties, memo, type RefObject, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { BattleMap, Piece, Thing } from '@/api/contract'
import { useWorld } from '@/ui'
import { Effects, isBurning, keyOf, useBlasts } from './Effects'
import { chance, drawnBox, Region, SQUARE, type Standing } from './geometry'
import { CannotPaint, canPaint, giveUpPainting } from './painting'
import { Darkness, RoomNames } from './Rooms'
import { FRAMES } from './stage/frames'
import type { Era, Moving } from './stage/stage'
import { Terrain } from './Terrain'

interface Props {
  map: BattleMap
  /** The address of a picture that takes the place of the floors. */
  picture?: string | null
  players?: boolean
  /** Everybody whose name should not be written over. */
  crowd?: Standing[]
}

const NOBODY: Standing[] = []

/** The place, with whatever moves in it by itself. Painted where the computer can do it quickly, drawn everywhere else. */
export const Scenery = ({ crowd = NOBODY, ...place }: Props) => <>
  <Place {...place} />
  {!place.players && <svg viewBox={`0 0 ${place.map.width * SQUARE} ${place.map.height * SQUARE}`} className="map-layer map-notes" aria-hidden="true">
    <RoomNames map={place.map} crowd={crowd} />
  </svg>}
</>

const Place = ({ map, picture = null, players = false }: Omit<Props, 'crowd'>) => {
  const { maps } = useWorld()
  const [able, setAble] = useState(canPaint)
  if (maps === 'drawn' || !able) return <><Terrain map={map} picture={picture} players={players} /><Effects map={map} /></>
  return <Painted map={map} picture={picture} players={players} era={maps} onUnable={(trouble) => { if (trouble instanceof CannotPaint) giveUpPainting(); setAble(false) }} />
}

const load = () => import('./stage/stage')

/** Only what can be seen, so that a new name for a room does not paint everything again. */
const visible = ({ width, height, ground, pieces, rooms }: BattleMap) => JSON.stringify({
  width, height, ground, pictureId: null,
  pieces: pieces.map((piece) => ({ ...piece, note: '' })),
  rooms: rooms.map((room) => ({ ...room, name: '', unexplored: false })),
})

const FADE = 420
/** A connection that drops for a moment, or a screen that wakes up, deserves another try. */
const TRY_AGAIN = [1_000, 4_000]
const GROWN = 1.2

/** How wide the map is on the screen, in dots. A little more or less is not worth painting again. */
const useDots = (sheet: RefObject<HTMLElement | null>) => {
  const [dots, setDots] = useState<number | null>(null)
  useEffect(() => {
    let later: ReturnType<typeof setTimeout> | undefined
    const measure = () => {
      const now = (sheet.current?.clientWidth ?? 0) * window.devicePixelRatio
      setDots((before) => (before === null || now > before * GROWN ? now : before))
    }
    const settle = () => {
      clearTimeout(later)
      later = setTimeout(measure, 250)
    }
    const watch = new ResizeObserver(settle)
    if (sheet.current) watch.observe(sheet.current)
    measure()
    return () => { clearTimeout(later); watch.disconnect() }
  }, [sheet])
  return dots
}

/** Lays a new picture over the old one, which leaves once it is covered. */
const lay = (layer: HTMLElement | null, picture: ImageBitmap | null) => {
  if (!layer) return picture?.close()
  const before = [...layer.children]
  if (picture) {
    const canvas = document.createElement('canvas')
    canvas.width = picture.width
    canvas.height = picture.height
    canvas.getContext('bitmaprenderer')?.transferFromImageBitmap(picture)
    layer.append(canvas)
  }
  setTimeout(() => before.forEach((old) => old.remove()), FADE)
}

const Painted = ({ map, picture, players, era, onUnable }: Required<Omit<Props, 'crowd'>> & { era: Era; onUnable: (trouble: unknown) => void }) => {
  const sheet = useRef<HTMLDivElement>(null)
  const still = useRef<HTMLDivElement>(null)
  const embers = useRef<HTMLDivElement>(null)
  const unable = useRef(onUnable)
  useEffect(() => { unable.current = onUnable })
  const seen = visible(map)
  const dots = useDots(sheet)

  useEffect(() => {
    if (dots === null) return
    const left = new AbortController()
    let again: ReturnType<typeof setTimeout> | undefined
    const wanted = JSON.parse(seen) as BattleMap
    const detail = Math.max(40, Math.min(110, dots / wanted.width))
    const attempt = (failed: number) => void load().then(({ paint }) => paint({
      map: wanted, era, picture, detail, signal: left.signal,
      onPicture: (painted) => { lay(still.current, painted.still); lay(embers.current, painted.embers) },
    })).catch((trouble: unknown) => {
      if (left.signal.aborted) return
      const pause = TRY_AGAIN[failed]
      if (trouble instanceof CannotPaint || pause === undefined) unable.current(trouble)
      else again = setTimeout(() => attempt(failed + 1), pause)
    })
    attempt(0)
    return () => { clearTimeout(again); left.abort() }
  }, [seen, era, picture, dots])

  return <>
    <div ref={sheet} className="map-layer map-painting" aria-hidden="true">
      <div ref={still} className="map-layer" />
      <div ref={embers} className="map-layer map-firelight" />
      <Motion map={map} />
    </div>
    <Notes map={map} players={players} />
  </>
}

const useMoving = () => {
  const [moving, setMoving] = useState<Moving | null>(null)
  useEffect(() => {
    let here = true
    load().then(({ movingPictures }) => movingPictures()).then((pictures) => { if (here) setMoving(pictures) }, () => undefined)
    return () => { here = false }
  }, [])
  return moving
}

const HIGH_FLAMES: Partial<Record<Thing, { up: number; size: number }>> = { TORCH: { up: 0.42, size: 0.75 }, BRAZIER: { up: 0.3, size: 1.15 }, FIRE: { up: 0.24, size: 1.25 } }

interface Flame { x: number; y: number; size: number; beat: number }

const flamesOf = (piece: Piece): Flame[] => {
  const middle = { x: piece.x + piece.w / 2, y: piece.y + piece.h / 2 }
  if (piece.kind === 'LIGHT') {
    const at = piece.thing && HIGH_FLAMES[piece.thing]
    return at ? [{ x: middle.x, y: middle.y - at.up, size: at.size, beat: chance(piece.x, piece.y, 3) }] : []
  }
  return Array.from({ length: Math.min(14, piece.w * piece.h * 2) }, (_, index) => ({
    x: piece.x + piece.w * (0.12 + 0.76 * chance(piece.x + index, piece.y, 5)),
    y: piece.y + piece.h * (0.1 + 0.7 * chance(piece.x, piece.y + index, 9)),
    size: 0.9 + chance(index, piece.x, 2) * 0.9, beat: chance(index, piece.y, 6),
  })).sort((one, other) => one.y - other.y)
}

const place = (map: BattleMap, { x, y, size }: Pick<Flame, 'x' | 'y' | 'size'>): CSSProperties => ({
  left: `${((x - size / 2) / map.width) * 100}%`, top: `${((y - size * 0.72) / map.height) * 100}%`, width: `${(size / map.width) * 100}%`,
})

/** A strip that slides past a small window, one picture at a time. */
const Strip = ({ src, className, style }: { src: string; className: string; style: CSSProperties }) => (
  <span className={`map-strip ${className}`} style={style}><img src={src} alt="" style={{ width: `${FRAMES * 100}%` }} /></span>
)

const Pool = memo(function Pool({ map, ripples }: { map: BattleMap; ripples: string }) {
  const id = useId()
  const water = useMemo(() => Region.of(map.pieces.filter(({ kind, thing }) => kind === 'WATER' && thing === null)), [map.pieces])
  if (water.isEmpty) return null
  return <svg viewBox={`0 0 ${map.width * SQUARE} ${map.height * SQUARE}`} className="map-layer map-ripples">
    <defs>
      <clipPath id={`${id}-pool`}><path d={water.fill} /></clipPath>
      <pattern id={`${id}-ripple`} width={SQUARE * 3} height={SQUARE * 3} patternUnits="userSpaceOnUse"><image href={ripples} width={SQUARE * 3} height={SQUARE * 3} /></pattern>
    </defs>
    <g clipPath={`url(#${id}-pool)`}>
      {['slow', 'quick'].map((pace) => <rect key={pace} x={-SQUARE * 3} y={-SQUARE * 3} width={(map.width + 8) * SQUARE} height={(map.height + 8) * SQUARE} fill={`url(#${id}-ripple)`} data-pace={pace} />)}
    </g>
  </svg>
})

const Motion = ({ map }: { map: BattleMap }) => {
  const moving = useMoving()
  const blasts = useBlasts(map.pieces)
  if (!moving) return null
  return <>
    <Pool map={map} ripples={moving.ripples} />
    {map.pieces.filter(isBurning).flatMap((piece) => flamesOf(piece).map((flame, index) => (
      <Strip key={`${keyOf(piece)} ${index}`} src={moving.flames} className="map-fire"
        style={{ ...place(map, flame), '--beat': `${-flame.beat}s`, '--pace': `${0.85 + flame.beat * 0.5}s` } as CSSProperties} />)))}
    {blasts.map((piece) => {
      const size = Math.max(piece.w, piece.h) + 4.5
      return <Strip key={keyOf(piece)} src={moving.blast} className="map-explosion" style={place(map, { x: piece.x + piece.w / 2, y: piece.y + piece.h / 2 + size * 0.22, size })} />
    })}
  </>
}

const Lock = ({ piece }: { piece: Piece }) => {
  const { x, y, width, height } = drawnBox(piece)
  return <g transform={`translate(${x + width / 2} ${y + height / 2})`} className="map-lock">
    <circle r="13" /><path d="M-4 -1v-3a4 4 0 0 1 8 0v3M-6 -1h12v8h-12Z" />
  </g>
}

/** What a picture cannot say: the squares, what is locked, what comes later, and where it is dark. */
const Notes = memo(function Notes({ map, players }: { map: BattleMap; players: boolean }) {
  const id = useId()
  const [width, height] = [map.width * SQUARE, map.height * SQUARE]
  const lines = [
    ...Array.from({ length: map.width - 1 }, (_, index) => `M${(index + 1) * SQUARE} 0V${height}`),
    ...Array.from({ length: map.height - 1 }, (_, index) => `M0 ${(index + 1) * SQUARE}H${width}`),
  ].join('')
  return <svg viewBox={`0 0 ${width} ${height}`} className="map-layer map-notes" aria-hidden="true">
    <path d={lines} className="map-squares-dark" /><path d={lines} className="map-squares-light" />
    {map.pieces.map((piece, index) => piece.kind === 'DOOR' && piece.state === 'LOCKED' && <Lock key={index} piece={piece} />)}
    {map.pieces.map((piece, index) => piece.state === 'ABSENT' && <rect key={index} {...drawnBox(piece)} rx="6" className="map-absent" />)}
    <Darkness map={map} id={id} players={players} />
  </svg>
})
