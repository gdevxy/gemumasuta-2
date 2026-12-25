import { useEffect, useId, useMemo, useRef, type ReactNode } from 'react'
import type { BattleMap, Id } from '@/api/contract'
import { SQUARE, centreOf, drawnSpots, metresBetween, type Spot } from './geometry'
import { labelSizeForTable, placeLabels } from './labels'
import { Terrain } from './Terrain'
import { Token } from './Token'
import { labelOf, type MapToken } from './tokens'
import { useTokenMove, type HeldToken } from './useTokenMove'
import './map.css'

interface Props {
  map: BattleMap
  /** Read out in place of the picture. */
  label: string
  tokens?: MapToken[]
  turnOf?: Id | null
  selectedId?: Id | null
  /** `desk` keeps squares large enough to touch and scrolls when needed. `table` shows everything at once, with large names. */
  fit?: 'desk' | 'table'
  onSelect?: (id: Id) => void
  /** Without it, tokens stay where they are. */
  onMove?: (id: Id, to: Spot) => void
  /** Drawn above the terrain and below the tokens, in units of `SQUARE` per square. */
  children?: ReactNode
}

const DESK_LABEL = 21

const Ruler = ({ held }: { held: HeldToken }) => {
  const [from, to] = [centreOf(held.from), held.drawnAt]
  const metres = metresBetween(held.from, held.to)
  return <g className="map-ruler" aria-hidden="true">
    <rect x={held.to.x * SQUARE + 2} y={held.to.y * SQUARE + 2} width={SQUARE - 4} height={SQUARE - 4} className="map-landing" />
    {metres > 0 && <path d={`M${from.x} ${from.y}L${to.x} ${to.y}`} className="map-measure" />}
  </g>
}

const Distance = ({ held, map }: { held: HeldToken; map: BattleMap }) => {
  const metres = metresBetween(held.from, held.to)
  if (metres === 0) return null
  const above = held.drawnAt.y > SQUARE * 1.6
  return <text className="map-distance" x={Math.max(40, Math.min(map.width * SQUARE - 40, held.drawnAt.x))}
    y={held.drawnAt.y + (above ? -42 : 66)}>{metres} m</text>
}

const NEAR_EDGE = 60

/** Scrolls only the map, and only when the spot is hidden or close to the edge. */
const bringIntoFrame = (frame: HTMLElement | null, map: BattleMap, spot: Spot) => {
  if (!frame) return
  const scale = frame.scrollWidth / (map.width * SQUARE)
  const [left, top] = [spot.x * scale, spot.y * scale]
  const visible = left > frame.scrollLeft + NEAR_EDGE && left < frame.scrollLeft + frame.clientWidth - NEAR_EDGE
    && top > frame.scrollTop + NEAR_EDGE / 2 && top < frame.scrollTop + frame.clientHeight - NEAR_EDGE / 2
  if (!visible) frame.scrollTo?.({ left: left - frame.clientWidth / 2, top: top - frame.clientHeight / 2, behavior: 'smooth' })
}

const spoken = (held: HeldToken | null, tokens: MapToken[]) => {
  if (!held || held.dragging) return ''
  const name = tokens.find(({ id }) => id === held.id)?.name
  return `${name}: ${metresBetween(held.from, held.to)} metres. Enter to stay here, Escape to go back.`
}

export const BattleMapView = ({
  map, label, tokens = [], turnOf = null, selectedId = null, fit = 'desk', onSelect, onMove, children,
}: Props) => {
  const id = useId()
  const svg = useRef<SVGSVGElement>(null)
  const { held, handlersFor } = useTokenMove({ map, svg, onSelect, onMove })
  const spots = useMemo(() => drawnSpots(tokens), [tokens])
  const labelSize = fit === 'table' ? labelSizeForTable(map) : DESK_LABEL
  const frame = useRef<HTMLDivElement>(null)
  const inFocus = spots.get(selectedId ?? turnOf ?? '')
  const [focusX, focusY] = [inFocus?.x, inFocus?.y]
  useEffect(() => {
    if (focusX !== undefined && focusY !== undefined) bringIntoFrame(frame.current, map, { x: focusX, y: focusY })
  }, [focusX, focusY, map])
  const labels = useMemo(() => {
    const named = tokens.map((token) => ({ id: token.id, x: token.x, y: token.y, text: labelOf(token) }))
    return placeLabels(named, labelSize, map)
  }, [tokens, labelSize, map])

  return <div ref={frame} className="map-frame" data-fit={fit}
    style={{ '--map-columns': map.width, '--map-rows': map.height } as React.CSSProperties}>
    <div className="map-sheet">
      <Terrain map={map} />
      <svg ref={svg} viewBox={`0 0 ${map.width * SQUARE} ${map.height * SQUARE}`} className="map-layer"
        role="group" aria-label={label}>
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
        {held && <Distance held={held} map={map} />}
      </svg>
    </div>
    {onMove && <p className="sr-only" role="status">{spoken(held, tokens)}</p>}
  </div>
}
