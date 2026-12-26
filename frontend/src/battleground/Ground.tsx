import type { BattleMap, Ground as GroundKind } from '@/api/contract'
import { SQUARE, chance } from './geometry'

const range = (count: number) => Array.from({ length: count }, (_, index) => index)

type Surfaced = Pick<BattleMap, 'width' | 'height' | 'ground'>

interface Tint { x: number; y: number; w: number; h: number; strength: number }

const TintedRects = ({ tints }: { tints: Tint[] }) => tints.map(({ x, y, w, h, strength }) => (
  <rect key={`${x} ${y}`} x={x} y={y} width={w} height={h}
    className={strength > 0.5 ? 'map-tint-light' : 'map-tint-dark'} opacity={Math.abs(strength - 0.5) * 2} />
))

const tilesOf = (size: number, { width, height }: Surfaced): Tint[] =>
  range(Math.ceil((width * SQUARE) / size)).flatMap((column) =>
    range(Math.ceil((height * SQUARE) / size)).map((row) => (
      { x: column * size, y: row * size, w: size, h: size, strength: chance(column, row) })))

const Joints = ({ size, map }: { size: number; map: Surfaced }) => {
  const [w, h] = [map.width * SQUARE, map.height * SQUARE]
  const down = range(Math.ceil(w / size) - 1).map((index) => `M${(index + 1) * size} 0V${h}`)
  const across = range(Math.ceil(h / size) - 1).map((index) => `M0 ${(index + 1) * size}H${w}`)
  const path = [...down, ...across].join('')
  return <>
    <path d={path} className="map-joint" />
    <path d={path} className="map-joint-light" transform="translate(1.5 1.5)" />
  </>
}

const Slabs = ({ map }: { map: Surfaced }) => <>
  <TintedRects tints={tilesOf(SQUARE * 4, map)} />
  <Joints size={SQUARE * 4} map={map} />
</>

const Tiles = ({ map }: { map: Surfaced }) => <>
  <TintedRects tints={tilesOf(SQUARE, map)} />
  <Joints size={SQUARE} map={map} />
</>

const LANE_INSET = 0.6

const Road = ({ map }: { map: Surfaced }) => {
  const [w, h] = [map.width * SQUARE, map.height * SQUARE]
  const inset = SQUARE * LANE_INSET
  const wide = map.width >= map.height
  return <>
    <path className="map-lane" d={wide ? `M${inset} ${h / 2}H${w}` : `M${w / 2} ${inset}V${h}`} />
    <path className="map-kerb" d={wide ? `M0 ${inset}H${w}M0 ${h - inset}H${w}` : `M${inset} 0V${h}M${w - inset} 0V${h}`} />
  </>
}

const PLANK = SQUARE / 2

const Planks = ({ map }: { map: Surfaced }) => {
  const w = map.width * SQUARE
  const planks = range(map.height * 2).flatMap((row) => {
    const offset = Math.round(chance(row, 3) * 4) * SQUARE
    return range(Math.ceil(map.width / 5) + 1).map((index) => {
      const x = Math.max(0, index * SQUARE * 5 - offset)
      const end = Math.min(w, (index + 1) * SQUARE * 5 - offset)
      return { x, y: row * PLANK, w: end - x, h: PLANK, strength: chance(index, row, 2) }
    }).filter((plank) => plank.w > 0)
  })
  return <>
    <TintedRects tints={planks} />
    <path className="map-joint" d={planks.map(({ x, y, w: long, h }) => `M${x} ${y}h${long}M${x} ${y}v${h}`).join('')} />
  </>
}

const Meadow = ({ map }: { map: Surfaced }) => {
  const squares = tilesOf(SQUARE, map)
  const tufts = squares.filter(({ strength }) => strength > 0.45).map(({ x, y, strength }) => {
    const left = x + strength * 30
    const foot = y + 15 + chance(x, y, 5) * 30
    return `M${left} ${foot}l-4 -9M${left + 3} ${foot}v-12M${left + 6} ${foot}l4 -8`
  })
  return <>
    {squares.filter(({ strength }) => strength < 0.2).map(({ x, y, strength }) => (
      <ellipse key={`${x} ${y}`} cx={x} cy={y} rx={60 + strength * 200} ry={40 + strength * 120}
        className="map-tint-dark" opacity="0.7" />))}
    <path className="map-tuft" d={tufts.join('')} />
  </>
}

const Plates = ({ map }: { map: Surfaced }) => {
  const size = SQUARE * 2
  const plates = tilesOf(size, map)
  const rivets = plates.flatMap(({ x, y }) =>
    [[9, 9], [size - 9, 9], [9, size - 9], [size - 9, size - 9]].map(([dx = 0, dy = 0]) => `M${x + dx} ${y + dy}h.01`))
  const tread = plates.flatMap(({ x, y }) => range(9).map((index) => {
    const [dx, dy] = [25 + (index % 3) * 25, 25 + Math.floor(index / 3) * 25]
    return index % 2 ? `M${x + dx - 5} ${y + dy - 5}l10 10` : `M${x + dx - 5} ${y + dy + 5}l10 -10`
  }))
  return <>
    <TintedRects tints={plates} />
    <path className="map-tread" d={tread.join('')} />
    <Joints size={size} map={map} />
    <path className="map-rivet" d={rivets.join('')} />
  </>
}

const SURFACES: Record<GroundKind, (props: { map: Surfaced }) => React.ReactNode> = {
  CONCRETE: Slabs, ASPHALT: Road, TILE: Tiles, WOOD: Planks, GRASS: Meadow, METAL: Plates,
  FLAGSTONE: Tiles, DIRT: Slabs, CAVE: Slabs, SAND: Meadow, SNOW: Meadow,
}

/** A street is only a street outdoors. */
export const Ground = ({ map, id, indoors = false }: { map: Surfaced; id: string; indoors?: boolean }) => {
  const Surface = SURFACES[indoors && map.ground === 'ASPHALT' ? 'CONCRETE' : map.ground]
  const size = { width: map.width * SQUARE, height: map.height * SQUARE }
  return <g>
    <defs>
      <filter id={`${id}-grain`} x="0" y="0" width="1" height="1">
        <feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="4" seed="4" />
        <feColorMatrix values="0 0 0 0 .8  0 0 0 0 .9  0 0 0 0 .86  .9 .4 0 0 -.62" />
      </filter>
    </defs>
    <rect {...size} className="map-ground" data-ground={map.ground} />
    <Surface map={map} />
    <rect {...size} className="map-grain" filter={`url(#${id}-grain)`} />
    <path className="map-grid" d={[
      ...range(map.width - 1).map((index) => `M${(index + 1) * SQUARE} 0V${size.height}`),
      ...range(map.height - 1).map((index) => `M0 ${(index + 1) * SQUARE}H${size.width}`),
    ].join('')} />
  </g>
}
