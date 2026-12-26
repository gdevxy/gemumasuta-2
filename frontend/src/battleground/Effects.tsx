import { useId, useState } from 'react'
import type { BattleMap, Piece } from '@/api/contract'
import { explodes, isFlame } from './changes'
import { chance, drawnBox, SQUARE } from './geometry'
import { cellsAlong, range } from './drawings/parts'

const Flame = ({ x, y, size, seed }: { x: number; y: number; size: number; seed: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <g className="map-flame" style={{ animationDelay: `${-seed * 1.3}s`, animationDuration: `${0.7 + seed * 0.6}s` }}>
      <path d="M0 -26C4 -16 15 -10 13 4A13 13 0 0 1 -13 4C-14 -5 -6 -8 -6 -16C-3 -14 -2 -12 -1 -10C1 -14 1 -20 0 -26Z" className="map-flame-outer" />
      <path d="M1 -13C3 -7 8 -4 7 4A7 7 0 0 1 -7 4C-7 -2 -2 -4 1 -13Z" className="map-flame-inner" />
    </g>
  </g>
)

const Flames = ({ piece }: { piece: Piece }) => {
  const { x, y, width, height } = drawnBox(piece)
  return cellsAlong(height, 50).flatMap((row) => cellsAlong(width, 52).map((column) => {
    const [seed, shift] = [chance(piece.x + column.index, piece.y + row.index, 5), chance(piece.x + column.index, piece.y + row.index, 9)]
    const spread = width > SQUARE ? (shift - 0.5) * 34 : 0
    return <Flame key={`${column.index} ${row.index}`} x={x + width / 2 + column.at + spread} y={y + height / 2 + row.at + 6 + (height > SQUARE ? (seed - 0.5) * 26 : 0)} size={0.8 + seed * 0.95} seed={shift} />
  }))
}

const POINTS = 26

const burst = (cx: number, cy: number, reach: number, seed: number) => `M${range(POINTS).map((point) => {
  const angle = (point / POINTS) * Math.PI * 2
  const radius = reach * (point % 2 ? 0.52 + chance(seed, point, 2) * 0.16 : 0.78 + chance(seed, point, 4) * 0.3)
  return `${cx + Math.cos(angle) * radius} ${cy + Math.sin(angle) * radius}`
}).join('L')}Z`

const Blast = ({ piece }: { piece: Piece }) => {
  const id = useId()
  const { x, y, width, height } = drawnBox(piece)
  const at = { cx: x + width / 2, cy: y + height / 2, r: Math.max(width, height) / 2 + SQUARE * 1.6 }
  return <g className="map-blast" style={{ transformOrigin: `${at.cx}px ${at.cy}px` }}>
    <radialGradient id={id}>
      <stop offset="0" stopColor="#fffbe6" /><stop offset=".3" stopColor="#ffd257" /><stop offset=".65" stopColor="#ff7a1f" /><stop offset="1" stopColor="#b3250c" stopOpacity=".5" />
    </radialGradient>
    <path d={burst(at.cx, at.cy, at.r * 1.15, piece.x + 3)} className="map-blast-smoke" />
    <path d={burst(at.cx, at.cy, at.r, piece.y + 1)} fill={`url(#${id})`} />
    <circle {...at} r={at.r * 0.26} className="map-blast-core" />
  </g>
}

export const keyOf = ({ kind, thing, x, y }: Piece) => `${kind} ${thing} ${x} ${y}`

export const isBurning = ({ kind, thing, state }: Piece) => state === 'BURNING' || (kind === 'LIGHT' && isFlame(thing) && state === null)

/** What blew up since the last look at the map. */
export const useBlasts = (pieces: Piece[]) => {
  const [seen, setSeen] = useState({ pieces, blasts: [] as Piece[] })
  if (seen.pieces === pieces) return seen.blasts
  const standing = new Set(seen.pieces.filter(({ state }) => state !== 'BROKEN').map(keyOf))
  const broken = pieces.filter((piece) => piece.state === 'BROKEN' && explodes(piece))
  const blasts = broken.filter((piece) => standing.has(keyOf(piece)) || seen.blasts.some((blast) => keyOf(blast) === keyOf(piece)))
  setSeen({ pieces, blasts })
  return blasts
}

/** Whatever moves by itself, apart from the still terrain, so that it can burn without repainting everything. */
export const Effects = ({ map }: { map: BattleMap }) => {
  const blasts = useBlasts(map.pieces)
  const burning = map.pieces.filter(isBurning)
  if (burning.length + blasts.length === 0) return null
  return <svg viewBox={`0 0 ${map.width * SQUARE} ${map.height * SQUARE}`} className="map-layer map-effects" aria-hidden="true">
    {burning.map((piece) => <Flames key={keyOf(piece)} piece={piece} />)}
    {blasts.map((piece) => <Blast key={keyOf(piece)} piece={piece} />)}
  </svg>
}
