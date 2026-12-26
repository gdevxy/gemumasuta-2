import type { BattleMap, Piece, Thing } from '@/api/contract'
import { drawnBox, SQUARE } from './geometry'
import { isFlame } from './changes'
import { placeOf } from './Things'

type Glow = 'lamp' | 'neon' | 'fire'
const UNLIT: (Thing | null)[] = ['AIRCRAFT', 'CART', 'BOAT']
const GLOWS: Glow[] = ['lamp', 'neon', 'fire']

const glowOf = ({ thing, state }: Piece): Glow => (state === 'BURNING' || isFlame(thing) ? 'fire' : thing === 'NEON' || thing === 'CRYSTAL' ? 'neon' : 'lamp')

const isLit = ({ kind, state }: Piece) => (kind === 'LIGHT' ? state === null : state === 'BURNING')

const discOf = (piece: Piece) => {
  const { x, y, width, height } = drawnBox(piece)
  return { cx: x + width / 2, cy: y + height / 2, r: Math.max(width, height) / 2 + SQUARE * (glowOf(piece) === 'neon' ? 3 : 4) }
}

const Bulb = ({ piece }: { piece: Piece }) => {
  const { cx, cy } = discOf(piece)
  const lit = isLit(piece)
  if (piece.thing === 'NEON') {
    const across = piece.w >= piece.h
    const reach = (Math.max(piece.w, piece.h) * SQUARE) / 2 - 8
    return <path d={across ? `M${cx - reach} ${cy}H${cx + reach}` : `M${cx} ${cy - reach}V${cy + reach}`} className="map-tube" data-lit={lit} />
  }
  if (isFlame(piece.thing)) return <g>
    <circle cx={cx} cy={cy} r="17" className="thing m-dark" />
    <circle cx={cx} cy={cy} r="12" className="map-embers" data-lit={lit} />
  </g>
  return <g>
    <circle cx={cx} cy={cy} r="12" className="map-fitting" />
    <circle cx={cx} cy={cy} r="7.5" className="map-bulb" data-lit={lit} />
  </g>
}

const Headlights = ({ piece, map, id }: { piece: Piece; map: BattleMap; id: string }) => {
  const { long, wide: room, transform } = placeOf(piece, map)
  const wide = Math.min(room, long * 0.46)
  const lamp = wide * 0.17
  return <g transform={transform}>
    <path className="map-headlight" d={`M${long / 2 - 7} ${-wide * 0.4}h6v${lamp}h-6ZM${long / 2 - 7} ${wide * 0.4}h6v${-lamp}h-6Z`} />
    <path className="map-taillight" d={`M${-long / 2 + 1} ${-wide * 0.4}h5v${lamp}h-5ZM${-long / 2 + 1} ${wide * 0.4}h5v${-lamp}h-5Z`} />
    <path fill={`url(#${id}-beam)`} transform={`translate(${long / 2} 0)`} className="map-beam"
      d={`M0 ${-wide * 0.36}L200 ${-wide * 0.95}V${wide * 0.95}L0 ${wide * 0.36}Z`} />
  </g>
}

export const Lighting = ({ map, id }: { map: BattleMap; id: string }) => {
  const lamps = map.pieces.filter(({ kind }) => kind === 'LIGHT')
  const lit = map.pieces.filter(isLit)
  const driving = map.pieces.filter(({ kind, thing, state }) => kind === 'VEHICLE' && !UNLIT.includes(thing) && state === null)
  const size = { width: map.width * SQUARE, height: map.height * SQUARE }
  return <g>
    <defs>
      {GLOWS.map((glow) => <radialGradient key={glow} id={`${id}-glow-${glow}`} data-glow={glow}>
        <stop offset="0" className="map-lamp-stop" stopOpacity=".62" />
        <stop offset=".35" className="map-lamp-stop" stopOpacity=".2" />
        <stop offset="1" className="map-lamp-stop" stopOpacity="0" />
      </radialGradient>)}
      <radialGradient id={`${id}-hole`}>
        <stop offset="0" stopColor="black" />
        <stop offset=".45" stopColor="black" stopOpacity=".6" />
        <stop offset="1" stopColor="black" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}-beam`}>
        <stop offset="0" className="map-lamp-stop" stopOpacity=".5" />
        <stop offset="1" className="map-lamp-stop" stopOpacity="0" />
      </linearGradient>
    </defs>
    {lamps.map((piece, index) => <Bulb key={index} piece={piece} />)}
    {lamps.length > 0 && <>
      <mask id={`${id}-unlit`} maskUnits="userSpaceOnUse" x="0" y="0" {...size}>
        <rect {...size} fill="white" />
        {lit.map((piece, index) => <circle key={index} {...discOf(piece)} fill={`url(#${id}-hole)`} />)}
      </mask>
      <rect {...size} className="map-night" data-out={lit.length === 0} mask={`url(#${id}-unlit)`} />
    </>}
    {driving.map((piece, index) => <Headlights key={index} piece={piece} map={map} id={id} />)}
    {lit.map((piece, index) => <g key={index}>
      <circle {...discOf(piece)} fill={`url(#${id}-glow-${glowOf(piece)})`} className="map-glow" />
      {piece.kind === 'LIGHT' && <circle {...discOf(piece)} r={discOf(piece).r * 0.5} className="map-reach" />}
    </g>)}
  </g>
}
