import { chance } from '../geometry'
import { cellsAlong, jitter, range, Slab, toneOf, type Shape } from './parts'

const blob = (radius: number, seed: number, lobes: number) => {
  const points = range(lobes).map((index) => {
    const angle = (index / lobes) * Math.PI * 2
    const reach = radius * (0.84 + chance(seed, index, 13) * 0.22)
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, angle }
  })
  const [first] = points
  return `M${first?.x} ${first?.y}` + points.map((point, index) => {
    const next = points[(index + 1) % lobes] ?? point
    const bulge = radius * 1.18
    const middle = point.angle + Math.PI / lobes
    return `Q${Math.cos(middle) * bulge} ${Math.sin(middle) * bulge} ${next.x} ${next.y}`
  }).join('') + 'Z'
}

const Canopy = ({ r, seed }: { r: number; seed: number }) => <>
  <path d={blob(r, seed, 11)} className="thing m-leaf-dark" />
  <path d={blob(r * 0.78, seed + 3, 9)} transform={`translate(${-r * 0.08} ${-r * 0.1})`} className="thing-leaf-middle" />
  <path d={blob(r * 0.5, seed + 8, 8)} transform={`translate(${-r * 0.2} ${-r * 0.24})`} className="thing-leaf-light" />
  <path className="thing-leaf-gap" d={range(9).map((index) => {
    const angle = index * 2.4
    const reach = r * (0.25 + (index / 9) * 0.55)
    return `M${Math.cos(angle) * reach} ${Math.sin(angle) * reach}q4 -5 8 0`
  }).join('')} />
</>

export const Trees = ({ long, wide, seed }: Shape) => cellsAlong(long, wide).map(({ index, size, at }) => (
  <g key={index} transform={`translate(${at} 0)`}><Canopy r={Math.min(size, wide) / 2 + 4} seed={seed + index * 5} /></g>))

export const Bushes = ({ long, wide, seed }: Shape) => cellsAlong(long, 32).flatMap((column) => cellsAlong(wide, 38).map((row) => (
  <g key={`${column.index} ${row.index}`} transform={`translate(${column.at + jitter(seed, column.index, 3)} ${row.at + jitter(seed, row.index + 5, 4)})`}>
    <Canopy r={Math.min(24, wide / 2)} seed={seed + column.index * 3 + row.index} />
  </g>)))

export const Barrier = ({ long, wide }: Shape) => {
  const deep = Math.min(wide, 26)
  return cellsAlong(long, 98).map(({ index, size, at }) => (
    <g key={index}>
      <Slab x={at - size / 2 + 1} y={-deep / 2} w={size - 2} h={deep} r={3} m="stone" />
      <Slab x={at - size / 2 + 5} y={-deep / 5} w={size - 10} h={deep * 0.4} r={2} m="stone-light" />
      <path className="thing-hazard" d={`M${at - size / 2 + 8} ${deep / 2 - 4}h${size - 16}`} />
    </g>))
}

const stone = (r: number, seed: number) => `M${range(6).map((corner) => {
  const angle = (corner / 6) * Math.PI * 2
  const reach = r * (0.65 + chance(seed, corner, 21) * 0.5)
  return `${Math.cos(angle) * reach} ${Math.sin(angle) * reach}`
}).join('L')}Z`

export const Rubble = ({ long, wide, seed }: Shape) => {
  const count = Math.min(60, Math.ceil((long * wide) / 260))
  return range(count).map((index) => {
    const big = index % 4 === 0
    return <path key={index} d={stone(big ? 13 : 6 + chance(seed, index, 4) * 4, seed + index)}
      className={`thing m-${big ? 'stone-light' : 'stone'}`}
      transform={`translate(${jitter(seed, index, long / 2 - 10)} ${jitter(seed + 50, index, wide / 2 - 10)})`} />
  })
}

export const Pillar = ({ long, wide }: Shape) => {
  const size = Math.min(long, wide)
  return <>
    <Slab x={-long / 2} y={-wide / 2} w={long} h={wide} r={4} m="stone" />
    <rect x={-long / 2 + 7} y={-wide / 2 + 7} width={long - 14} height={wide - 14} rx={size * 0.2} className="thing m-stone-light" />
  </>
}

export const Splinters = ({ long, wide, seed, m }: Shape & { m: string }) => {
  const count = Math.max(6, Math.ceil((long * wide) / 420))
  return range(Math.min(40, count)).map((index) => (
    <g key={index} transform={`translate(${jitter(seed, index, long / 2)} ${jitter(seed + 31, index, wide / 2)}) rotate(${chance(seed, index, 8) * 180})`}>
      <Slab x={-9 - toneOf(seed + index, 6)} y={-2.5} w={18 + toneOf(seed + index, 12)} h={5} r={1} m={m} tone={toneOf(seed + index, 3)} />
    </g>))
}
