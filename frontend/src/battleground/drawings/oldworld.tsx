import { chance } from '../geometry'
import { cellsAlong, jitter, range, Slab, type Shape, toneOf } from './parts'

const lump = (r: number, seed: number, corners = 9) => `M${range(corners).map((corner) => {
  const angle = (corner / corners) * Math.PI * 2
  const reach = r * (0.8 + chance(seed, corner, 17) * 0.3)
  return `${Math.cos(angle) * reach} ${Math.sin(angle) * reach}`
}).join('L')}Z`

const Plinth = ({ long, wide }: Shape) => <Slab x={-long / 2} y={-wide / 2} w={long} h={wide} r={4} m="stone" />

export const Pines = ({ long, wide, seed }: Shape) => cellsAlong(long, wide).map(({ index, size, at }) => {
  const r = Math.min(size, wide) / 2 + 3
  return <g key={index} transform={`translate(${at} 0) rotate(${chance(seed, index, 3) * 60})`}>
    {['m-leaf-dark', 'thing-leaf-middle', 'thing-leaf-light'].map((leaf, layer) => (
      <path key={leaf} className={layer ? leaf : `thing ${leaf}`} d={`M${range(18).map((point) => {
        const reach = r * (1 - layer * 0.32) * (point % 2 ? 0.66 : 1)
        return `${Math.cos((point / 18 + layer * 0.05) * Math.PI * 2) * reach} ${Math.sin((point / 18 + layer * 0.05) * Math.PI * 2) * reach}`
      }).join('L')}Z`} />))}
  </g>
})

export const Boulders = ({ long, wide, seed }: Shape) => cellsAlong(long, wide).map(({ index, size, at }) => {
  const r = Math.min(size, wide) / 2
  return <g key={index} transform={`translate(${at} 0)`}>
    <path d={lump(r, seed + index)} className="thing m-stone" />
    <path d={lump(r * 0.6, seed + index + 4, 7)} transform={`translate(${-r * 0.15} ${-r * 0.18})`} className="m-stone-light" />
  </g>
})

export const Stalagmites = ({ long, wide, seed }: Shape) => range(5).map((index) => (
  <g key={index} transform={`translate(${index ? jitter(seed, index, long / 3) : 0} ${index ? jitter(seed + 9, index, wide / 3) : 0})`}>
    <path d={lump(index ? 7 : 14, seed + index, 7)} className="thing m-stone" /><circle r={index ? 2.5 : 5} className="m-stone-light" />
  </g>))

const Rings = ({ r }: { r: number }) => <><circle r={r} className="thing m-wood" data-tone="2" />{[0.72, 0.45, 0.2].map((part) => <circle key={part} r={r * part} className="thing-ring" />)}</>

export const Stump = ({ long, wide }: Shape) => <><circle r={Math.min(long, wide) / 2} className="thing m-wood" data-tone="1" /><Rings r={Math.min(long, wide) * 0.38} /></>

export const Log = ({ long, wide }: Shape) => {
  const deep = Math.min(wide, 28)
  return <><Slab x={-long / 2} y={-deep / 2} w={long} h={deep} r={7} m="wood" tone={1} /><path className="thing-seam" d={`M${-long / 2 + 8} -5H${long / 2 - 20}M${-long / 2 + 18} 4H${long / 2 - 8}`} /></>
}

export const Tent = ({ long, wide }: Shape) => <>
  <Slab x={-long / 2} y={-wide / 2} w={long} h={wide / 2} m="linen" /><Slab x={-long / 2} y={0} w={long} h={wide / 2} m="cloth" />
  <path className="thing-frame" d={`M${-long / 2} 0H${long / 2}`} />
</>

export const Well = ({ long, wide }: Shape) => {
  const r = Math.min(long, wide) / 2
  return <><circle r={r} className="thing m-stone" /><circle r={r * 0.68} className="thing m-glass-dark" /><Slab x={-r} y={-4} w={r * 2} h={8} m="wood" /></>
}

export const Hay = ({ long, wide }: Shape) => cellsAlong(long, 48).map(({ index, size, at }) => (
  <g key={index}><rect x={at - size / 2 + 2} y={-wide / 2 + 2} width={size - 4} height={wide - 4} rx="4" className="thing m-hay" />
    <path className="thing-rib" d={`M${at - size / 5} ${-wide / 2 + 2}v${wide - 4}M${at + size / 5} ${-wide / 2 + 2}v${wide - 4}`} /></g>))

export const Sacks = ({ long, wide, seed }: Shape) => cellsAlong(long, 22).flatMap((column) => cellsAlong(wide, 22).map((row) => (
  <path key={`${column.index} ${row.index}`} transform={`translate(${column.at} ${row.at})`} d={lump(12, seed + column.index * 3 + row.index)} className="thing m-hay" />)))

export const Chest = ({ long, wide }: Shape) => {
  const deep = Math.min(wide, 30)
  return <><Slab x={-long / 2} y={-deep / 2} w={long} h={deep} r={5} m="wood" /><path className="thing-hazard" strokeDasharray="none" d={`M${-long / 4} ${-deep / 2}v${deep}M${long / 4} ${-deep / 2}v${deep}`} /><circle cy={deep / 2 - 3} r="4" className="thing m-steel" /></>
}

export const Bench = ({ long, wide }: Shape) => <Slab x={-long / 2} y={-Math.min(wide, 18) / 2} w={long} h={Math.min(wide, 18)} m="wood" tone={2} />

export const Bookcase = ({ long, wide, seed }: Shape) => {
  const deep = Math.min(wide, 32)
  return <><Slab x={-long / 2} y={-deep / 2} w={long} h={deep} m="wood" tone={1} />{cellsAlong(long - 10, 7).map(({ index, at }) => <Slab key={index} x={at - 3} y={-deep / 2 + 6} w={6} h={deep - 12} r={1} m="painted" tone={toneOf(seed + index, 4)} />)}</>
}

export const Statue = (shape: Shape) => <><Plinth {...shape} /><path d="M-13 4Q-12 -8 0 -8T13 4Q8 12 0 11T-13 4Z" className="thing m-stone-light" /><circle cy="-1" r="6" className="thing m-stone-light" /></>

export const Altar = (shape: Shape) => <><Plinth {...shape} /><Slab x={-shape.long / 6} y={-shape.wide / 2} w={shape.long / 3} h={shape.wide} m="painted" tone={0} /><circle r="6" className="thing m-hay" /></>

export const Coffin = ({ long, wide }: Shape) => {
  const deep = Math.min(wide, 36) / 2
  return <path className="thing m-stone-light" d={`M${-long / 2} ${-deep * 0.6}L${-long / 4} ${-deep}L${long / 2} ${-deep * 0.6}V${deep * 0.6}L${-long / 4} ${deep}L${-long / 2} ${deep * 0.6}Z`} />
}

export const Throne = ({ long, wide }: Shape) => <><Slab x={-long / 2} y={-wide / 2} w={long} h={wide} r={4} m="hay" /><Slab x={-long / 2 + 9} y={-wide / 2 + 12} w={long - 18} h={wide - 18} m="painted" tone={0} /></>

export const Anvil = ({ long, wide }: Shape) => <><circle r={Math.min(long, wide) / 2 - 3} className="thing m-wood" /><path className="thing m-dark" d="M-14 -6H8L17 0L8 6H-14Z" /></>

export const Cart = ({ long, wide }: Shape) => <>
  <path className="thing-frame" d={`M${long / 4} ${-wide / 4}H${long / 2}M${long / 4} ${wide / 4}H${long / 2}`} />
  <Slab x={-long / 2} y={-wide / 2 + 8} w={long * 0.75} h={wide - 16} m="wood" />
  <path className="thing-seam" d={range(4).map((plank) => `M${-long / 2} ${-wide / 2 + 8 + ((plank + 1) * (wide - 16)) / 5}h${long * 0.75}`).join('')} />
  <Slab x={-long / 4} y={-wide / 2} w={34} h={7} m="dark" /><Slab x={-long / 4} y={wide / 2 - 7} w={34} h={7} m="dark" />
</>

export const Boat = ({ long, wide }: Shape) => <>
  <path className="thing m-wood" d={`M${-long / 2} ${-wide * 0.3}Q0 ${-wide * 0.62} ${long / 2} 0Q0 ${wide * 0.62} ${-long / 2} ${wide * 0.3}Z`} />
  <path className="m-wood" data-tone="1" d={`M${-long / 2 + 8} ${-wide * 0.2}Q0 ${-wide * 0.44} ${long / 2 - 20} 0Q0 ${wide * 0.44} ${-long / 2 + 8} ${wide * 0.2}Z`} />
  <Slab x={-long / 5} y={-wide * 0.4} w={10} h={wide * 0.8} m="wood" tone={2} /><Slab x={long / 8} y={-wide * 0.36} w={10} h={wide * 0.72} m="wood" tone={2} />
</>
