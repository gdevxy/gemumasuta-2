import type { SVGProps } from 'react'
import { SQUARE, type Spot } from './geometry'
import { initials, useWorld } from '@/ui'
import { conditionWord, type MapToken } from './tokens'

const radiusOf = (space: number) => (space * SQUARE) / 2 - 2

const outlineOf = (player: boolean, r: number) => {
  if (player) return `M${-r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
  const corner = r * 0.42
  return `M${[[-corner, -r], [corner, -r], [r, -corner], [r, corner], [corner, r], [-corner, r], [-r, corner], [-r, -corner]].map((point) => point.join(' ')).join('L')}Z`
}

const HiddenMark = ({ r }: { r: number }) => <g className="map-hidden-mark" transform={`translate(${r * 0.74} ${-r * 0.74})`}>
  <circle r="11" />
  <path d="M-6 0q6 -7 12 0q-6 7 -12 0M-6 6L6 -6" />
</g>

/** How much of them is left, for the game master alone. */
const Strength = ({ r, left }: { r: number; left: number }) => {
  const round = 2 * Math.PI * r
  return <g transform="rotate(-90)" className="map-strength" data-low={left <= 0.5}>
    <circle r={r} /><circle r={r} strokeDasharray={`${round * left} ${round}`} />
  </g>
}

interface Props extends SVGProps<SVGGElement> {
  token: MapToken; at: Spot; clipId: string
  hasTurn: boolean; selected: boolean; dragging: boolean; interactive: boolean
}

const describe = ({ name, player, ally, condition, hidden, marks = [], x, y }: MapToken, hasTurn: boolean, badlyHurt: string) => [
  name, player ? 'player' : ally ? 'ally' : 'opponent', conditionWord(condition, badlyHurt), ...marks.map((mark) => mark.toLowerCase()),
  hidden && 'hidden from the table', hasTurn && 'their turn', `column ${x + 1}, row ${y + 1}`,
].filter(Boolean).join(', ')

export const Token = ({ token, at, clipId, hasTurn, selected, dragging, interactive, ...handlers }: Props) => {
  const { player, ally, portraitId, condition, hidden, space = 1, strength = 1 } = token
  const { badlyHurt } = useWorld()
  const letters = initials(token.name)
  const r = radiusOf(space)
  const outline = outlineOf(player, r)
  const [reach, cross] = [(space * SQUARE) / 2 + 5, r * 0.65]
  const name = describe(token, hasTurn, badlyHurt)
  return <g data-token={token.id} data-side={player || ally ? 'player' : 'foe'} data-hidden={hidden} data-out={condition === 'OUT'}
    data-turn={hasTurn} data-dragging={dragging} className="map-token" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
    {...(interactive ? { role: 'button', tabIndex: 0, 'aria-pressed': selected } : { role: 'img' })} aria-label={name}
    {...handlers}>
    {interactive && <rect x={-reach} y={-reach} width={reach * 2} height={reach * 2} fill="transparent" />}
    <ellipse cx="5" cy="8" rx={r + 3} ry={r + 1} className="map-token-shadow" />
    {hasTurn && <circle r={r + 10} className="map-turn-ring" />}
    {selected && <circle r={r + 6} className="map-selected-ring" />}
    <circle r={r + 13} className="map-focus-ring" />
    <g className="map-token-face">
      <defs>
        <clipPath id={clipId}><path d={outline} /></clipPath>
        <linearGradient id={`${clipId}-rim`} x1=".2" y1="0" x2=".8" y2="1">
          <stop offset="0" className="map-rim-lit" /><stop offset=".45" className="map-rim-plain" /><stop offset="1" className="map-rim-dark" />
        </linearGradient>
      </defs>
      <path d={outline} className="map-token-body" />
      {portraitId
        ? <image href={`/api/pictures/${portraitId}`} x={-r} y={-r} width={r * 2} height={r * 2.6} preserveAspectRatio="xMidYMin slice" clipPath={`url(#${clipId})`} />
        : <text y={(letters.length > 2 ? 0.26 : 0.37) * r} fontSize={(letters.length > 2 ? 0.78 : 1.08) * r} className="map-initials">{letters}</text>}
      <path d={outline} className="map-token-edge" />
      <path d={outline} className="map-token-rim" stroke={`url(#${clipId}-rim)`} strokeWidth={3 + space} />
      {strength < 1 && condition !== 'OUT' && <Strength r={r - 4} left={strength} />}
      {condition === 'OUT' && <path d={`M${-cross} ${-cross}L${cross} ${cross}M${cross} ${-cross}L${-cross} ${cross}`} className="map-out-cross" />}
    </g>
    {hidden && <HiddenMark r={r} />}
  </g>
}
