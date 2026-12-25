import { range, Slab, toneOf, type Shape } from './parts'

const Wheels = ({ at, wide, size = 26 }: { at: number[]; wide: number; size?: number }) => at.flatMap((x) => [-1, 1].map((side) =>
  <rect key={`${x} ${side}`} x={x - size / 2} y={side * (wide / 2 - 3) - 5} width={size} height="10" rx="3" className="thing m-tyre" />))

export const Car = ({ long, wide: room, seed }: Shape) => {
  const wide = Math.min(room, long * 0.46)
  const [l, w] = [long / 2, wide / 2]
  return <g data-tone={toneOf(seed, 5)}>
    <Wheels at={[-l * 0.6, l * 0.62]} wide={wide} />
    <path className="thing m-car" d={`M${-l + 10} ${-w}H${l - 26}Q${l - 3} ${-w + 1} ${l} ${-w * 0.55}V${w * 0.55}Q${l - 3} ${w - 1} ${l - 26} ${w}H${-l + 10}Q${-l} ${w} ${-l} ${w - 12}V${-w + 12}Q${-l} ${-w} ${-l + 10} ${-w}Z`} />
    <path className="thing-crease" d={`M${l * 0.36} ${-w * 0.66}L${l - 8} ${-w * 0.5}M${l * 0.36} ${w * 0.66}L${l - 8} ${w * 0.5}M${-l + 8} ${-w * 0.7}H${-l * 0.7}M${-l + 8} ${w * 0.7}H${-l * 0.7}`} />
    <path className="thing m-glass-dark" d={`M${l * 0.38} ${-w * 0.74}Q${l * 0.48} 0 ${l * 0.38} ${w * 0.74}L${l * 0.13} ${w * 0.6}V${-w * 0.6}Z`} />
    <path className="thing m-glass-dark" d={`M${-l * 0.7} ${-w * 0.68}Q${-l * 0.76} 0 ${-l * 0.7} ${w * 0.68}L${-l * 0.5} ${w * 0.56}V${-w * 0.56}Z`} />
    <path className="thing m-glass-dark" d={`M${-l * 0.5} ${-w * 0.84}H${l * 0.2}L${l * 0.1} ${-w * 0.68}H${-l * 0.46}ZM${-l * 0.5} ${w * 0.84}H${l * 0.2}L${l * 0.1} ${w * 0.68}H${-l * 0.46}Z`} />
    <path className="thing-shine" d={`M${l * 0.36} ${-w * 0.5}Q${l * 0.41} ${-w * 0.2} ${l * 0.4} ${w * 0.05}L${l * 0.2} ${-w * 0.1}V${-w * 0.44}Z`} />
    <Slab x={-l * 0.44} y={-w * 0.58} w={l * 0.53} h={w * 1.16} r={6} m="car-roof" />
    <path className="thing m-car" d={`M${l * 0.27} ${-w * 0.96}l-3 -8h8l3 8ZM${l * 0.27} ${w * 0.96}l-3 8h8l3 -8Z`} />
  </g>
}

export const Van = ({ long, wide, seed }: Shape) => {
  const [l, w] = [long / 2, Math.min(wide, long * 0.5) / 2]
  return <g data-tone={toneOf(seed, 5)}>
    <Wheels at={[-l * 0.62, l * 0.6]} wide={w * 2} />
    <path className="thing m-car" d={`M${-l + 5} ${-w}H${l - 16}Q${l} ${-w + 2} ${l} ${-w * 0.6}V${w * 0.6}Q${l} ${w - 2} ${l - 16} ${w}H${-l + 5}Q${-l} ${w} ${-l} ${w - 5}V${-w + 5}Q${-l} ${-w} ${-l + 5} ${-w}Z`} />
    <path className="thing m-glass-dark" d={`M${l * 0.72} ${-w * 0.8}Q${l * 0.84} 0 ${l * 0.72} ${w * 0.8}L${l * 0.52} ${w * 0.68}V${-w * 0.68}Z`} />
    <Slab x={-l * 0.92} y={-w * 0.8} w={l * 1.38} h={w * 1.6} r={5} m="car-roof" />
    <path className="thing-crease" d={range(5).map((index) => `M${-l * 0.8 + index * l * 0.27} ${-w * 0.68}v${w * 1.36}`).join('')} />
    <path className="thing-crease" d={`M${-l} 0h${l * 0.08}`} />
  </g>
}

export const Truck = ({ long, wide, seed }: Shape) => {
  const w = wide / 2
  const cab = Math.min(wide * 0.75, long * 0.28)
  const box = long - cab - 7
  const [l, front] = [long / 2, long / 2 - cab]
  return <g data-tone={toneOf(seed, 5)}>
    <Wheels at={[-l + 28, -l + 60, front + cab * 0.6]} wide={wide * 0.94} />
    <Slab x={-l + box - 4} y={-w * 0.3} w={14} h={w * 0.6} m="dark" />
    <Slab x={front} y={-w * 0.9} w={cab} h={w * 1.8} r={10} m="car" />
    <path className="thing m-glass-dark" d={`M${l - cab * 0.12} ${-w * 0.72}Q${l - cab * 0.04} 0 ${l - cab * 0.12} ${w * 0.72}L${l - cab * 0.4} ${w * 0.64}V${-w * 0.64}Z`} />
    <Slab x={front + 5} y={-w * 0.66} w={cab * 0.42} h={w * 1.32} r={5} m="car-roof" />
    <Slab x={-l} y={-w} w={box} h={wide} m="trailer" />
    <path className="thing-rib-soft" d={range(Math.floor(box / 24) - 1).map((index) => `M${-l + (index + 1) * 24} ${-w + 5}v${wide - 10}`).join('')} />
    <path className="thing-frame-soft" d={`M${-l + 4} ${-w + 4}h${box - 8}v${wide - 8}h${8 - box}Z`} />
  </g>
}

const Rotor = ({ x, y, r }: { x: number; y: number; r: number }) => <g transform={`translate(${x} ${y})`}>
  <circle r={r} className="thing m-dark" />
  <circle r={r - 5} className="thing-rotor" />
  <path className="thing-blade" d={range(5).map((blade) => {
    const angle = (blade * Math.PI * 2) / 5 + 0.4
    return `M0 0L${Math.cos(angle) * (r - 6)} ${Math.sin(angle) * (r - 6)}`
  }).join('')} />
  <circle r={r * 0.18} className="thing m-steel" />
</g>

export const Aircraft = ({ long, wide }: Shape) => {
  const [l, w] = [long / 2, wide / 2]
  const body = Math.min(w * 0.34, l * 0.3)
  const r = Math.min(w * 0.36, l * 0.3)
  return <>
    <path className="thing m-hull" d={`M${l * 0.3} ${-body * 0.8}L${l * 0.18} ${-w + r}H${-l * 0.14}L${-l * 0.3} ${-body * 0.8}ZM${l * 0.3} ${body * 0.8}L${l * 0.18} ${w - r}H${-l * 0.14}L${-l * 0.3} ${body * 0.8}Z`} />
    <path className="thing m-hull" d={`M${-l * 0.7} ${-body * 0.4}L${-l} ${-w * 0.42}H${-l * 0.82}L${-l * 0.5} ${-body * 0.5}ZM${-l * 0.7} ${body * 0.4}L${-l} ${w * 0.42}H${-l * 0.82}L${-l * 0.5} ${body * 0.5}Z`} />
    <path className="thing m-hull" d={`M${l} 0Q${l * 0.9} ${-body} ${l * 0.4} ${-body}H${-l * 0.4}L${-l * 0.94} ${-body * 0.34}V${body * 0.34}L${-l * 0.4} ${body}H${l * 0.4}Q${l * 0.9} ${body} ${l} 0Z`} />
    <path className="thing m-glass-dark" d={`M${l * 0.92} 0Q${l * 0.82} ${-body * 0.72} ${l * 0.52} ${-body * 0.7}L${l * 0.46} 0L${l * 0.52} ${body * 0.7}Q${l * 0.82} ${body * 0.72} ${l * 0.92} 0Z`} />
    <path className="thing-crease" d={`M${l * 0.36} ${-body}v${body * 2}M${-l * 0.3} ${-body}v${body * 2}M${-l * 0.3} 0H${-l * 0.9}M${l * 0.46} 0H${l * 0.9}`} />
    <Slab x={-l * 0.2} y={-body * 0.55} w={l * 0.42} h={body * 1.1} r={4} m="hull-light" />
    <Rotor x={l * 0.03} y={-w + r} r={r} />
    <Rotor x={l * 0.03} y={w - r} r={r} />
  </>
}
