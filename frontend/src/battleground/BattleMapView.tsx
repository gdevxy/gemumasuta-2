import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Area, BattleMap, Id, Measure } from '@/api/contract'
import { blockAround, squaresOf } from './area'
import { AreaOnMap } from './AreaOnMap'
import { SQUARE, centreOf, distanceBetween, drawnBox, drawnSpots, inUnits, inWords, METRES, type Spot } from './geometry'
import { labelSizeForDesk, labelSizeForTable, placeLabels } from './labels'
import { Scenery } from './Scenery'
import { Token } from './Token'
import { useWorld } from '@/ui'
import { labelOf, type MapToken } from './tokens'
import { useTokenMove, type HeldToken } from './useTokenMove'
import { conditionOf, changesOf } from './changes'
import { modelOf } from './models'
import './battleground.css'

interface Props {
  map: BattleMap
  /** Read out in place of the picture. */
  label: string
  tokens?: MapToken[]
  /** How the game counts distances. */
  measure?: Measure
  turnOf?: Id | null
  selectedId?: Id | null
  /** `desk` keeps squares large enough to touch and scrolls when needed. `build` fits the width. `table` shows everything at once, with large names. */
  fit?: 'desk' | 'build' | 'table'
  onSelect?: (id: Id) => void
  /** Without it, tokens stay where they are. */
  onMove?: (id: Id, to: Spot) => void
  /** Drawn above the terrain and below the tokens, in units of `SQUARE` per square. */
  children?: ReactNode
  /** Drawn above everybody. */
  overlay?: ReactNode
  areas?: Area[]
  /** The address of the picture that lies under everything. */
  picture?: string | null
  /** A piece, a room or an area of the map, by its place in the list. */
  selectedPlace?: MapPlace | null
  onSelectPlace?: (place: MapPlace) => void
}

export interface MapPlace { type: 'piece' | 'room' | 'area'; index: number }

const Ruler = ({ held }: { held: HeldToken }) => {
  const [from, to] = [centreOf({ ...held.from, space: held.space }), held.drawnAt]
  const side = held.space * SQUARE - 4
  const moved = held.from.x !== held.to.x || held.from.y !== held.to.y
  return <g className="map-ruler" aria-hidden="true">
    <rect x={held.to.x * SQUARE + 2} y={held.to.y * SQUARE + 2} width={side} height={side} className="map-landing" />
    {moved && <path d={`M${from.x} ${from.y}L${to.x} ${to.y}`} className="map-measure" />}
  </g>
}

const Distance = ({ held, map, measure }: { held: HeldToken; map: BattleMap; measure: Measure }) => {
  const distance = distanceBetween(measure, held.from, held.to)
  if (distance === 0) return null
  const reach = (held.space * SQUARE) / 2
  const above = held.drawnAt.y > SQUARE + reach
  return <text className="map-distance" x={Math.max(40, Math.min(map.width * SQUARE - 40, held.drawnAt.x))}
    y={held.drawnAt.y + (above ? -reach - 17 : reach + 41)}>{inUnits(measure, distance)}</text>
}

const NEAR_EDGE = 60

/** Scrolls only the map, and only when the spot is hidden or close to the edge. */
const bringIntoFrame = (frame: HTMLElement | null, columns: number, spot: Spot) => {
  if (!frame) return
  const scale = frame.scrollWidth / (columns * SQUARE)
  const [left, top] = [spot.x * scale, spot.y * scale]
  const visible = left > frame.scrollLeft + NEAR_EDGE && left < frame.scrollLeft + frame.clientWidth - NEAR_EDGE
    && top > frame.scrollTop + NEAR_EDGE / 2 && top < frame.scrollTop + frame.clientHeight - NEAR_EDGE / 2
  if (!visible) frame.scrollTo?.({ left: left - frame.clientWidth / 2, top: top - frame.clientHeight / 2 })
}

const spoken = (held: HeldToken | null, tokens: MapToken[], measure: Measure) => {
  if (!held || held.dragging) return ''
  const name = tokens.find(({ id }) => id === held.id)?.name
  return `${name}: ${inWords(measure, distanceBetween(measure, held.from, held.to))}. Enter to stay here, Escape to go back.`
}

const STEPS: Record<string, number | undefined> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

const isActivation = ({ key }: React.KeyboardEvent) => key === 'Enter' || key === ' '

/** What can be touched on the map besides people: things something can happen to, rooms and areas. One stop for the Tab key, arrows go on from there. */
const Places = ({ map, areas, selected, onSelect }: { map: BattleMap; areas: Area[]; selected: MapPlace | null; onSelect: (place: MapPlace) => void }) => {
  const rooms = map.rooms.map((room, index) => ({ type: 'room' as const, index, box: room, shown: true, name: `${room.name || 'Room'}, ${room.unexplored ? 'not seen' : 'seen'} by the players` }))
  const pieces = map.pieces.map((piece, index) => ({
    type: 'piece' as const, index, box: piece, shown: changesOf(piece).length > 0 || piece.note !== '',
    name: [modelOf(piece).name, conditionOf(piece), `column ${piece.x + 1}, row ${piece.y + 1}`].filter(Boolean).join(', '),
  }))
  const laid = areas.map((area, index) => {
    const box = blockAround(squaresOf(map, area))
    return { type: 'area' as const, index, box: box ?? { x: 0, y: 0, w: 0, h: 0 }, shown: box !== null, name: `${area.name}, an area the players see` }
  })
  const places = [...rooms, ...laid, ...pieces].filter(({ shown }) => shown)
  const [reached, setReached] = useState(0)
  const stop = Math.min(reached, places.length - 1)
  const group = useRef<SVGGElement>(null)
  const press = (event: React.KeyboardEvent, at: number) => {
    const step = STEPS[event.key]
    if (step) (group.current?.children[(at + step + places.length) % places.length] as SVGGElement).focus()
    else if (isActivation(event) && places[at]) onSelect({ type: places[at].type, index: places[at].index })
    else return
    event.preventDefault()
  }
  return <g ref={group} role="group" aria-label="The place">
    {places.map(({ type, index, box, name }, at) => (
      <g key={`${type} ${index}`} role="button" tabIndex={at === stop ? 0 : -1} aria-label={name} aria-pressed={selected?.type === type && selected.index === index} className="map-target-item"
        onFocus={() => setReached(at)} onClick={() => onSelect({ type, index })} onKeyDown={(event) => press(event, at)}>
        <rect {...drawnBox(box)} rx="4" className="map-target" />
      </g>))}
  </g>
}

export const BattleMapView = ({
  map, label, tokens = [], measure = METRES, turnOf = null, selectedId = null, fit = 'desk', onSelect, onMove, children, overlay, areas = [], picture = null, selectedPlace = null, onSelectPlace,
}: Props) => {
  const id = useId()
  const { badlyHurt } = useWorld()
  const svg = useRef<SVGSVGElement>(null)
  const { held, handlersFor } = useTokenMove({ map, svg, onSelect, onMove })
  const spots = useMemo(() => drawnSpots(tokens), [tokens])
  const labelSize = fit === 'table' ? labelSizeForTable(map) : labelSizeForDesk(map)
  const frame = useRef<HTMLDivElement>(null)
  const inFocus = spots.get(selectedId ?? turnOf ?? '')
  const [focusX, focusY] = [inFocus?.x, inFocus?.y]
  useEffect(() => {
    if (focusX !== undefined && focusY !== undefined) bringIntoFrame(frame.current, map.width, { x: focusX, y: focusY })
  }, [focusX, focusY, map.width])
  const labels = useMemo(() => {
    const named = tokens.map((token) => ({ id: token.id, x: token.x, y: token.y, space: token.space, text: labelOf(token, badlyHurt) }))
    return placeLabels(named, labelSize, map)
  }, [tokens, labelSize, map, badlyHurt])

  return <div ref={frame} className="map-frame" data-fit={fit}
    style={{ '--map-columns': map.width, '--map-rows': map.height } as React.CSSProperties}>
    <div className="map-sheet">
      <Scenery map={map} picture={picture} players={fit === 'table'} crowd={tokens} />
      <svg ref={svg} viewBox={`0 0 ${map.width * SQUARE} ${map.height * SQUARE}`} className="map-layer"
        role="group" aria-label={label}>
        {onSelectPlace && <Places map={map} areas={areas} selected={selectedPlace} onSelect={onSelectPlace} />}
        {areas.map((area) => <AreaOnMap key={area.id} area={area} map={map} nameSize={labelSize * 0.9} people={tokens} />)}
        {children}
        {held && <Ruler held={held} />}
        {tokens.map((token) => {
          const isHeld = held?.id === token.id
          return <Token key={token.id} token={token} at={isHeld ? held.drawnAt : spots.get(token.id) ?? centreOf(token)} clipId={`${id}-${token.id}`}
            hasTurn={turnOf === token.id} selected={selectedId === token.id} dragging={isHeld && held.dragging}
            interactive={Boolean(onSelect)} {...(onSelect && handlersFor(token))} />
        })}
        <g className="map-labels" aria-hidden="true" fontSize={labelSize}>
          {tokens.filter((token) => held?.id !== token.id).map((token) => {
            const placed = labels.get(token.id)
            return placed && <text key={token.id} x={placed.at.x} y={placed.at.y} data-hidden={token.hidden}
              data-out={token.condition === 'OUT'}>{placed.text}</text>
          })}
        </g>
        {held && <Distance held={held} map={map} measure={measure} />}
        {overlay}
      </svg>
    </div>
    {onMove && <p className="sr-only" role="status">{spoken(held, tokens, measure)}</p>}
  </div>
}
