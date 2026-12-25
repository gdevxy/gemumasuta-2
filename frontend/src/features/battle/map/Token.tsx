import type { SVGProps } from 'react'
import { SQUARE, type Spot } from './geometry'
import { initials } from '@/ui'
import { conditionWord, type MapToken } from './tokens'

const RADIUS = 23
const CORNER = RADIUS * 0.42
const OCTAGON = [
  [-CORNER, -RADIUS], [CORNER, -RADIUS], [RADIUS, -CORNER], [RADIUS, CORNER],
  [CORNER, RADIUS], [-CORNER, RADIUS], [-RADIUS, CORNER], [-RADIUS, -CORNER],
].map((corner) => corner.join(' ')).join('L')

const Shape = ({ player, ...rest }: { player: boolean } & SVGProps<SVGPathElement>) =>
  <path d={player ? `M${-RADIUS} 0a${RADIUS} ${RADIUS} 0 1 0 ${RADIUS * 2} 0a${RADIUS} ${RADIUS} 0 1 0 ${-RADIUS * 2} 0Z` : `M${OCTAGON}Z`} {...rest} />

const HiddenMark = () => <g className="map-hidden-mark" transform="translate(17 -17)">
  <circle r="11" />
  <path d="M-6 0q6 -7 12 0q-6 7 -12 0M-6 6L6 -6" />
</g>

interface Props extends SVGProps<SVGGElement> {
  token: MapToken; at: Spot; clipId: string
  hasTurn: boolean; selected: boolean; dragging: boolean; interactive: boolean
}

const describe = ({ name, player, condition, hidden, x, y }: MapToken, hasTurn: boolean) => [
  name, player ? 'player' : 'opponent', conditionWord(condition),
  hidden && 'hidden from the table', hasTurn && 'their turn', `column ${x + 1}, row ${y + 1}`,
].filter(Boolean).join(', ')

export const Token = ({ token, at, clipId, hasTurn, selected, dragging, interactive, ...handlers }: Props) => {
  const { player, portraitId, condition, hidden } = token
  const letters = initials(token.name)
  return <g data-token={token.id} data-side={player ? 'player' : 'foe'} data-hidden={hidden} data-out={condition === 'OUT'}
    data-turn={hasTurn} data-dragging={dragging} className="map-token" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
    {...(interactive
      ? { role: 'button', tabIndex: 0, 'aria-label': describe(token, hasTurn), 'aria-pressed': selected }
      : { role: 'img', 'aria-label': describe(token, hasTurn) })}
    {...handlers}>
    {interactive && <rect x={-SQUARE * 0.6} y={-SQUARE * 0.6} width={SQUARE * 1.2} height={SQUARE * 1.2} fill="transparent" />}
    <ellipse cx="4" cy="8" rx="26" ry="23" className="map-shadow" />
    {hasTurn && <circle r="33" className="map-turn-ring" />}
    {selected && <circle r="29" className="map-selected-ring" />}
    <circle r="36" className="map-focus-ring" />
    <g className="map-token-face">
      <Shape player={player} className="map-token-body" />
      {portraitId
        ? <>
          <clipPath id={clipId}><Shape player={player} /></clipPath>
          <image href={`/api/pictures/${portraitId}`} x={-RADIUS} y={-RADIUS} width={RADIUS * 2} height={RADIUS * 2.6}
            preserveAspectRatio="xMidYMin slice" clipPath={`url(#${clipId})`} />
        </>
        : <text y={letters.length > 2 ? 6 : 8.5} data-long={letters.length > 2} className="map-initials">{letters}</text>}
      <Shape player={player} className="map-token-rim" />
      {condition === 'OUT' && <path d="M-15 -15L15 15M15 -15L-15 15" className="map-out-cross" />}
    </g>
    {hidden && <HiddenMark />}
  </g>
}
