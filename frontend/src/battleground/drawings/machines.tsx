import { chance } from '../geometry'
import { cellsAlong, range, Slab, toneOf, type Shape } from './parts'

export const Servers = ({ long, wide, seed }: Shape) => cellsAlong(long, 48).map(({ index, size, at }) => {
  const [x, y] = [at - size / 2 + 1.5, -wide / 2 + 2]
  const [w, h] = [size - 3, wide - 4]
  return <g key={index}>
    <Slab x={x} y={y} w={w} h={h} r={3} m="dark" />
    <path className="thing-vent" d={range(4).map((row) => `M${x + 6} ${y + 8 + row * 5}h${w - 12}`).join('')} />
    {range(5).map((light) => <circle key={light} cx={x + 8 + light * ((w - 16) / 4)} cy={y + h - 7} r="2" className="thing-led" data-tone={Math.floor(chance(seed + index, light, 3) * 3)} />)}
  </g>
})

const Fan = ({ x, y, r }: { x: number; y: number; r: number }) => <g transform={`translate(${x} ${y})`}>
  <circle r={r} className="thing m-dark" />
  <path className="thing-blade" d={range(6).map((blade) => {
    const angle = (blade * Math.PI) / 3
    return `M0 0L${Math.cos(angle) * r * 0.85} ${Math.sin(angle) * r * 0.85}`
  }).join('')} />
  <circle r={r * 0.25} className="thing m-steel" />
</g>

export const Machine = ({ long, wide, seed }: Shape) => {
  const [x, y] = [-long / 2, -wide / 2]
  const r = Math.min(wide * 0.3, long * 0.2)
  return <>
    <Slab x={x} y={y} w={long} h={wide} r={5} m="steel" tone={toneOf(seed, 2)} />
    <Slab x={x + long * 0.44} y={y + 7} w={long * 0.5} h={wide - 14} r={3} m="painted" tone={toneOf(seed, 4)} />
    <path className="thing-vent" d={range(Math.floor((wide - 30) / 7)).map((row) => `M${x + long * 0.52} ${y + 16 + row * 7}h${long * 0.2}`).join('')} />
    <path className="thing-hazard" d={`M${x + 5} ${-y - 4}h${long - 10}`} />
    <Fan x={x + long * 0.22} y={0} r={r} />
    <circle cx={x + long * 0.84} cy={y + wide * 0.35} r="4" className="thing-led" data-tone="1" />
  </>
}

export const Tank = ({ long, wide, seed }: Shape) => {
  const r = wide / 2
  const [x, y] = [-long / 2, -r]
  return <>
    <rect x={x} y={y} width={long} height={wide} rx={r} className="thing m-painted" data-tone={toneOf(seed, 4)} />
    <rect x={x + 6} y={y + 6} width={long - 12} height={wide - 12} rx={r - 6} className="thing-ring" />
    {long > wide * 1.4 && <path className="thing-frame-dark" d={`M${x + r} ${y + 2}v${wide - 4}M${-x - r} ${y + 2}v${wide - 4}`} />}
    <path className="thing-frame-dark" d={`M${x + r * 0.5} 0H${-x - r * 0.5}`} />
    <circle r={r * 0.32} className="thing m-steel" />
    <circle r={r * 0.16} className="thing-ring" />
  </>
}
