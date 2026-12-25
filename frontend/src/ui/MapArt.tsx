import { useId } from 'react'
import type { BattleMap, Piece } from '@/api/contract'

const LOOK = {
  WALL: { fill: 'var(--map-wall)', stroke: 'var(--map-wall-edge)' },
  COVER: { fill: 'var(--map-cover)', stroke: 'var(--map-cover-edge)' },
  VEHICLE: { fill: 'var(--map-vehicle)', stroke: 'var(--map-cover-edge)' },
  DOOR: { fill: 'var(--map-door)', stroke: 'var(--map-wall-edge)' },
  WATER: { fill: 'var(--map-water)', stroke: 'none' },
} as const

const BEHIND = ['WATER', 'LIGHT']
const inOrder = (pieces: Piece[]) => [
  ...pieces.filter(({ kind }) => BEHIND.includes(kind)),
  ...pieces.filter(({ kind }) => !BEHIND.includes(kind)),
]

/** One piece of a battle map, drawn in metres inside any svg. */
export function MapPiece({ piece }: { piece: Piece }) {
  const { kind, x, y, w, h } = piece
  const inset = kind === 'WALL' || kind === 'WATER' ? 0 : 0.08
  const box = { x: x + inset, y: y + inset, width: w - 2 * inset, height: h - 2 * inset }

  if (kind === 'LIGHT') return <Light piece={piece} />
  const { fill, stroke } = LOOK[kind]
  if (kind === 'WATER') return <rect {...box} rx={0.25} fill={fill} opacity={0.9} />
  if (kind === 'DOOR') return <rect {...box} rx={0.12} fill={fill} stroke={stroke} strokeWidth={0.06} />
  if (kind === 'WALL') return <rect {...box} fill={fill} stroke={stroke} strokeWidth={0.1} />

  const lengthwise = w >= h
  const ribs = Math.max(1, Math.floor((lengthwise ? w : h) * 2) - 1)
  return (
    <g>
      <rect {...box} x={box.x + 0.16} y={box.y + 0.22} rx={0.12} fill="#000" opacity={0.28} />
      <rect {...box} rx={kind === 'VEHICLE' ? 0.45 : 0.08} fill={fill} stroke={stroke} strokeOpacity={0.55} strokeWidth={0.05} />
      {kind === 'COVER' &&
        Array.from({ length: ribs }, (_, index) => (
          <rect
            key={index}
            x={lengthwise ? box.x + (index + 1) * 0.5 - 0.1 : box.x + 0.12}
            y={lengthwise ? box.y + 0.12 : box.y + (index + 1) * 0.5 - 0.1}
            width={lengthwise ? 0.12 : box.width - 0.24}
            height={lengthwise ? box.height - 0.24 : 0.12}
            fill="#000"
            opacity={0.16}
          />
        ))}
      {kind === 'VEHICLE' && (
        <rect
          x={box.x + box.width * (lengthwise ? 0.24 : 0.12)}
          y={box.y + box.height * (lengthwise ? 0.12 : 0.24)}
          width={box.width * (lengthwise ? 0.46 : 0.76)}
          height={box.height * (lengthwise ? 0.76 : 0.46)}
          rx={0.22}
          fill="#000"
          opacity={0.42}
        />
      )}
    </g>
  )
}

function Light({ piece: { x, y, w, h } }: { piece: Piece }) {
  const glow = useId()
  const center = { cx: x + w / 2, cy: y + h / 2 }
  return (
    <g>
      <radialGradient id={glow}>
        <stop offset="0" stopColor="var(--map-light)" stopOpacity="0.75" />
        <stop offset="0.35" stopColor="var(--map-light)" stopOpacity="0.28" />
        <stop offset="1" stopColor="var(--map-light)" stopOpacity="0" />
      </radialGradient>
      <ellipse {...center} rx={w / 2 + 3} ry={h / 2 + 3} fill={`url(#${glow})`} pointerEvents="none" />
      <circle {...center} r={0.24} fill="var(--map-light)" />
    </g>
  )
}

/** The ground, its squares and, unless they are drawn separately, its pieces. One unit is one metre. */
export function MapArt({ map, withPieces = true }: { map: BattleMap; withPieces?: boolean }) {
  const { width, height, ground, pieces } = map
  const lines = [
    ...Array.from({ length: width - 1 }, (_, index) => `M${index + 1} 0V${height}`),
    ...Array.from({ length: height - 1 }, (_, index) => `M0 ${index + 1}H${width}`),
  ]
  return (
    <g>
      <rect width={width} height={height} fill={`var(--map-${ground.toLowerCase()})`} />
      <path d={lines.join('')} stroke="var(--map-grid)" strokeWidth={0.03} fill="none" />
      {withPieces && inOrder(pieces).map((piece, index) => <MapPiece key={index} piece={piece} />)}
    </g>
  )
}
