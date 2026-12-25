import { cellsAlong, jitter, range, Slab, toneOf, type Shape } from './parts'

const Chair = ({ x, y, turn = 0, size = 24 }: { x: number; y: number; turn?: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={size * 0.3} className="thing m-cloth" />
    <rect x={-size / 2} y={size * 0.24} width={size} height={size * 0.3} rx={size * 0.14} className="thing m-dark" />
  </g>
)

export const Desk = ({ long, wide, seed }: Shape) => {
  const deep = wide * 0.68
  const top = -wide / 2
  return <>
    {cellsAlong(long, 100).map(({ index, at }) => <Chair key={index} x={at + jitter(seed, index, 8)} y={top + deep + 5} turn={jitter(seed, index + 9, 25)} size={Math.min(24, wide * 0.55)} />)}
    <Slab x={-long / 2} y={top} w={long} h={deep} r={3} m="wood" tone={toneOf(seed, 3)} />
    <path className="thing-seam" d={`M${-long / 2 + 4} ${top + deep * 0.33}h${long - 8}M${-long / 2 + 4} ${top + deep * 0.68}h${long - 8}`} />
    {cellsAlong(long, 100).map(({ index, at }) => (
      <g key={index}>
        <Slab x={at - 17} y={top + 4} w={34} h={7} r={2} m="dark" />
        <path className="thing-screen" d={`M${at - 14} ${top + 11}h28`} />
        <Slab x={at - 12} y={top + deep - 12} w={24} h={7} r={1.5} m="dark" />
        <g transform={`translate(${at + 31} ${top + deep * 0.55}) rotate(${jitter(seed, index + 3, 20)})`}>
          <Slab x={-6} y={-8} w={12} h={16} r={0.5} m="paper" />
          <path className="thing-print" d="M-3.5 -4h7M-3.5 -1h7M-3.5 2h5" />
        </g>
      </g>))}
  </>
}

export const Table = ({ long, wide, seed }: Shape) => {
  const room = wide > 70
  const [w, h] = room ? [long - 26, wide - 34] : [long, wide]
  const seats = room ? cellsAlong(w, 46) : []
  return <>
    {seats.map(({ index, at }) => <g key={index}>
      <Chair x={at + jitter(seed, index, 4)} y={h / 2 + 5} turn={jitter(seed, index, 15)} />
      <Chair x={at + jitter(seed, index + 5, 4)} y={-h / 2 - 5} turn={180 + jitter(seed, index + 5, 15)} />
    </g>)}
    <Slab x={-w / 2} y={-h / 2} w={w} h={h} r={7} m="wood" tone={toneOf(seed, 3)} />
    <path className="thing-seam" d={range(Math.floor(h / 13) - 1).map((index) => `M${-w / 2 + 5} ${-h / 2 + (index + 1) * 13}h${w - 10}`).join('')} />
    <circle cx={jitter(seed, 1, w * 0.3)} cy={jitter(seed, 2, h * 0.2)} r="5" className="thing m-paper" />
    <circle cx={jitter(seed, 3, w * 0.35)} cy={jitter(seed, 4, h * 0.25)} r="4" className="thing m-glass" />
  </>
}

export const Counter = ({ long, wide, seed }: Shape) => {
  const deep = Math.min(wide, 60)
  return <>
    <Slab x={-long / 2} y={-deep / 2} w={long} h={deep} r={4} m="wood" tone={toneOf(seed, 3)} />
    <Slab x={-long / 2 + 4} y={-deep / 2 + 4} w={long - 8} h={deep - 15} r={2} m="steel" />
    <Slab x={long * 0.22 - 12} y={-deep / 2 + 7} w={24} h={deep * 0.45} r={2} m="dark" />
    <path className="thing-screen" d={`M${long * 0.22 - 8} ${-deep / 2 + 11}h16`} />
    <circle cx={-long * 0.25} cy={-3} r="5" className="thing m-glass" />
    <circle cx={-long * 0.25 + 14} cy={2} r="4" className="thing m-paper" />
  </>
}

export const Sofa = ({ long, wide, seed }: Shape) => {
  const [x, y] = [-long / 2, -wide / 2]
  const arm = Math.min(9, long * 0.12)
  return <g data-tone={toneOf(seed, 3)}>
    <Slab x={x} y={y} w={long} h={wide} r={9} m="cloth-dark" />
    {cellsAlong(long - arm * 2, 46).map(({ index, size, at }) =>
      <Slab key={index} x={at - size / 2 + 1} y={y + wide * 0.32} w={size - 2} h={wide * 0.62} r={5} m="cloth" />)}
    <path className="thing-fold" d={`M${x + arm} ${y + wide * 0.17}h${long - arm * 2}`} />
  </g>
}

export const Bed = ({ long, wide }: Shape) => {
  const [x, y] = [-long / 2, -wide / 2 + 2]
  const h = wide - 4
  return <>
    <Slab x={x} y={y} w={long} h={h} r={4} m="steel" />
    <Slab x={x + 4} y={y + 3} w={long - 8} h={h - 6} r={5} m="paper" />
    <Slab x={x + 8} y={y + h * 0.18} w={long * 0.18} h={h * 0.64} r={5} m="linen" />
    <path className="thing m-cloth" d={`M${x + long * 0.36} ${y + 2}H${-x - 5}Q${-x - 2} ${y + 2} ${-x - 2} ${y + 6}V${y + h - 6}Q${-x - 2} ${y + h - 2} ${-x - 5} ${y + h - 2}H${x + long * 0.36}Q${x + long * 0.41} ${y + h / 2} ${x + long * 0.36} ${y + 2}Z`} />
    <path className="thing-fold" d={`M${x + long * 0.46} ${y + 8}q8 ${h / 2 - 8} 0 ${h - 16}M${x + long * 0.7} ${y + 6}q-7 ${h / 2 - 6} 3 ${h - 14}`} />
  </>
}
