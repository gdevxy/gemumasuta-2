import type { BattleMap, Piece } from '@/api/contract'
import { Region, SQUARE, chance } from './geometry'

const range = (count: number) => Array.from({ length: Math.max(0, count) }, (_, index) => index)

const drawn = ({ x, y, w, h }: Piece) => ({ x: x * SQUARE, y: y * SQUARE, width: w * SQUARE, height: h * SQUARE })

export const Water = ({ region, id }: { region: Region; id: string }) => region.isEmpty ? null : <g>
  <defs>
    <pattern id={`${id}-waves`} width="100" height="50" patternUnits="userSpaceOnUse">
      <path className="map-wave" d="M6 15q11 -8 22 0t22 0M56 38q9 -7 18 0t18 0" />
    </pattern>
    <clipPath id={`${id}-shore`}><path d={region.fill} /></clipPath>
  </defs>
  <path d={region.fill} className="map-water" />
  <path d={region.fill} fill={`url(#${id}-waves)`} />
  <g clipPath={`url(#${id}-shore)`}>
    <path d={region.litEdges} className="map-shore-deep" />
    <path d={region.litEdges + region.shadedEdges} className="map-shore" />
  </g>
</g>

export const Walls = ({ region, id }: { region: Region; id: string }) => region.isEmpty ? null : <g>
  <defs><clipPath id={`${id}-walls`}><path d={region.fill} /></clipPath></defs>
  <path d={region.fill} className="map-shadow" transform="translate(10 14)" />
  <path d={region.fill} className="map-wall" />
  <g clipPath={`url(#${id}-walls)`}>
    <path d={region.shadedEdges} className="map-wall-shaded" />
    <path d={region.litEdges} className="map-wall-lit" />
  </g>
</g>

const runsAcross = ({ x, y, w, h }: Piece, walls: Region) => {
  if (w !== h) return w > h
  return walls.has(x - 1, y) || walls.has(x + w, y) || !(walls.has(x, y - 1) || walls.has(x, y + h))
}

export const Door = ({ piece, walls }: { piece: Piece; walls: Region }) => {
  const { x, y, width, height } = drawn(piece)
  const across = runsAcross(piece, walls)
  const [long, deep] = across ? [width, height] : [height, width]
  return <g transform={across ? `translate(${x} ${y})` : `translate(${x + width} ${y}) rotate(90)`}>
    <rect width={long} height={deep} className="map-threshold" />
    <rect x="4" y={deep / 2 - 6} width={long - 8} height="12" rx="2" className="map-door" />
    {long >= SQUARE * 2 && <path d={`M${long / 2} ${deep / 2 - 6}v12`} className="map-door-split" />}
    <path d={`M3 ${deep / 2 - 12}v24M${long - 3} ${deep / 2 - 12}v24`} className="map-jamb" />
  </g>
}

const RIB = 13
const TONES = 3

export const Cover = ({ piece }: { piece: Piece }) => {
  const { x, y, width, height } = drawn(piece)
  const box = { x: x + 4, y: y + 4, width: width - 8, height: height - 8 }
  const across = width >= height
  const single = piece.w === 1 && piece.h === 1
  const ribs = range(Math.floor((across ? box.width : box.height) / RIB) - 1).map((index) => {
    const along = (index + 1) * RIB
    return across ? `M${box.x + along} ${box.y + 6}v${box.height - 12}` : `M${box.x + 6} ${box.y + along}h${box.width - 12}`
  })
  const planks = `M${box.x + 6} ${box.y + 6}L${box.x + box.width - 6} ${box.y + box.height - 6}M${box.x + box.width - 6} ${box.y + 6}L${box.x + 6} ${box.y + box.height - 6}`
  return <g className="map-cover" data-tone={Math.floor(chance(piece.x, piece.y, 7) * TONES)}>
    <rect {...box} className="map-shadow" transform="translate(7 10)" />
    <rect {...box} rx="3" className="map-cover-body" />
    <path d={single ? planks : ribs.join('')} className="map-cover-rib" />
    <rect x={box.x + 2} y={box.y + 2} width={box.width - 4} height={box.height - 4} rx="2" className="map-cover-rim" />
  </g>
}

const CAR_LENGTH = 6

const Car = ({ long, wide }: { long: number; wide: number }) => <>
  <rect x={-long / 2} y={-wide / 2} width={long} height={wide} rx={Math.min(18, wide / 3)} className="map-vehicle" />
  <rect x={-long * 0.32} y={-wide * 0.4} width={long * 0.56} height={wide * 0.8} rx="9" className="map-glass" />
  <rect x={-long * 0.2} y={-wide * 0.4} width={long * 0.28} height={wide * 0.8} rx="4" className="map-vehicle-roof" />
</>

const Truck = ({ long, wide }: { long: number; wide: number }) => {
  const cab = Math.min(wide * 0.75, long * 0.28)
  const box = long - cab - 7
  return <>
    <rect x={long / 2 - cab} y={-wide * 0.44} width={cab} height={wide * 0.88} rx="10" className="map-vehicle" />
    <rect x={long / 2 - cab * 0.48} y={-wide * 0.36} width={cab * 0.3} height={wide * 0.72} rx="5" className="map-glass" />
    <rect x={-long / 2} y={-wide / 2} width={box} height={wide} rx="2" className="map-trailer" />
    <path className="map-trailer-rib"
      d={range(Math.floor(box / 26) - 1).map((index) => `M${-long / 2 + (index + 1) * 26} ${-wide / 2 + 5}v${wide - 10}`).join('')} />
  </>
}

const headingOf = (piece: Piece, map: BattleMap) => {
  if (piece.w >= piece.h) return piece.x + piece.w / 2 <= map.width / 2 ? 0 : 180
  return piece.y + piece.h / 2 <= map.height / 2 ? 90 : 270
}

const vehicleShape = (piece: Piece, map: BattleMap) => {
  const { x, y, width, height } = drawn(piece)
  return {
    long: Math.max(width, height) - 8,
    wide: Math.min(width, height) - 12,
    transform: `translate(${x + width / 2} ${y + height / 2}) rotate(${headingOf(piece, map)})`,
  }
}

export const Vehicle = ({ piece, map }: { piece: Piece; map: BattleMap }) => {
  const { long, wide, transform } = vehicleShape(piece, map)
  const lamp = wide * 0.2
  const { x, y, width, height } = drawn(piece)
  return <g>
    <rect x={x + 12} y={y + 16} width={width - 10} height={height - 12} rx="14" className="map-shadow" />
    <g transform={transform}>
      {Math.max(piece.w, piece.h) >= CAR_LENGTH ? <Truck long={long} wide={wide} /> : <Car long={long} wide={wide} />}
      <path className="map-headlight" d={`M${long / 2 - 5} ${-wide * 0.38}h5v${lamp}h-5ZM${long / 2 - 5} ${wide * 0.38}h5v${-lamp}h-5Z`} />
      <path className="map-taillight" d={`M${-long / 2} ${-wide * 0.4}h5v${lamp}h-5ZM${-long / 2} ${wide * 0.4}h5v${-lamp}h-5Z`} />
    </g>
  </g>
}

export const Headlights = ({ piece, map, id }: { piece: Piece; map: BattleMap; id: string }) => {
  const { long, wide, transform } = vehicleShape(piece, map)
  return <g transform={transform}>
    <path fill={`url(#${id}-beam)`} transform={`translate(${long / 2} 0)`} className="map-beam"
      d={`M0 ${-wide * 0.36}L200 ${-wide * 0.95}V${wide * 0.95}L0 ${wide * 0.36}Z`} />
  </g>
}

const glowOf = (piece: Piece) => {
  const { x, y, width, height } = drawn(piece)
  return { cx: x + width / 2, cy: y + height / 2, r: Math.max(width, height) / 2 + SQUARE * 4 }
}

const TintedByNight = ({ map, lights, id }: { map: BattleMap; lights: Piece[]; id: string }) => {
  const size = { width: map.width * SQUARE, height: map.height * SQUARE }
  return <g>
    <mask id={`${id}-unlit`} maskUnits="userSpaceOnUse" x="0" y="0" {...size}>
      <rect {...size} fill="white" />
      {lights.map((piece) => <circle key={`${piece.x} ${piece.y}`} {...glowOf(piece)} fill={`url(#${id}-hole)`} />)}
    </mask>
    <rect {...size} className="map-night" mask={`url(#${id}-unlit)`} />
  </g>
}

const Lamp = ({ piece, id }: { piece: Piece; id: string }) => {
  const glow = glowOf(piece)
  return <g>
    <circle {...glow} fill={`url(#${id}-glow)`} className="map-glow" />
    <circle {...glow} r={glow.r * 0.5} className="map-reach" />
    <circle {...glow} r="10" className="map-bulb" />
  </g>
}

export const Lighting = ({ map, id }: { map: BattleMap; id: string }) => {
  const lights = map.pieces.filter(({ kind }) => kind === 'LIGHT')
  const vehicles = map.pieces.filter(({ kind }) => kind === 'VEHICLE')
  return <g>
    <defs>
      <radialGradient id={`${id}-glow`}>
        <stop offset="0" className="map-lamp-stop" stopOpacity=".62" />
        <stop offset=".35" className="map-lamp-stop" stopOpacity=".2" />
        <stop offset="1" className="map-lamp-stop" stopOpacity="0" />
      </radialGradient>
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
    {lights.length > 0 && <TintedByNight map={map} lights={lights} id={id} />}
    {vehicles.map((piece, index) => <Headlights key={index} piece={piece} map={map} id={id} />)}
    {lights.map((piece, index) => <Lamp key={index} piece={piece} id={id} />)}
  </g>
}
