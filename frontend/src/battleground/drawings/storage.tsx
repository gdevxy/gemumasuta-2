import { cellsAlong, jitter, range, Slab, toneOf, type Shape } from './parts'

const Crate = ({ w, h, seed }: { w: number; h: number; seed: number }) => {
  const [x, y] = [-w / 2, -h / 2]
  const frame = 7
  const boards = range(Math.floor((h - frame * 2) / 10))
  return <g transform={`rotate(${jitter(seed, 1, 2.5)})`}>
    <Slab x={x} y={y} w={w} h={h} m="wood" tone={toneOf(seed, 3)} />
    <path className="thing-seam" d={boards.map((index) => `M${x + frame} ${y + frame + (index + 1) * 10}h${w - frame * 2}`).join('')} />
    <path className="thing-frame" d={`M${x + frame / 2} ${y + frame / 2}h${w - frame}v${h - frame}h${frame - w}Z`} />
    {toneOf(seed + 5, 3) > 0 && <path className="thing-frame" d={`M${x + frame} ${y + frame}L${-x - frame} ${-y - frame}`} />}
    <path className="thing-nail" d={`M${x + 4} ${y + 4}h.01M${-x - 4} ${y + 4}h.01M${x + 4} ${-y - 4}h.01M${-x - 4} ${-y - 4}h.01`} />
  </g>
}

export const Crates = ({ long, wide, seed }: Shape) => cellsAlong(long, 72).flatMap((column) =>
  cellsAlong(wide, 72).map((row) => (
    <g key={`${column.index} ${row.index}`} transform={`translate(${column.at} ${row.at})`}>
      <Crate w={column.size - 4} h={row.size - 4} seed={seed + column.index * 3 + row.index * 5} />
    </g>)))

export const Container = ({ long, wide, seed }: Shape) => {
  const [x, y] = [-long / 2, -wide / 2]
  return <>
    <Slab x={x} y={y} w={long} h={wide} r={2} m="painted" tone={toneOf(seed, 4)} />
    <path className="thing-rib" d={range(Math.floor((long - 16) / 11)).map((index) => `M${x + 13 + index * 11} ${y + 6}v${wide - 12}`).join('')} />
    <path className="thing-rib-lit" d={range(Math.floor((long - 16) / 11)).map((index) => `M${x + 16 + index * 11} ${y + 6}v${wide - 12}`).join('')} />
    <path className="thing-frame-dark" d={`M${x + 3} ${y + 3}h${long - 6}v${wide - 6}h${6 - long}Z`} />
    {[[x, y], [-x - 9, y], [x, -y - 9], [-x - 9, -y - 9]].map(([cx = 0, cy = 0]) => <Slab key={`${cx} ${cy}`} x={cx} y={cy} w={9} h={9} r={1} m="steel" />)}
  </>
}

export const Barrels = ({ long, wide, seed }: Shape) => cellsAlong(long, 46).flatMap((column) =>
  cellsAlong(wide, 46).map((row) => {
    const r = Math.min(column.size, row.size) / 2 - 2
    const own = seed + column.index * 7 + row.index * 3
    return <g key={`${column.index} ${row.index}`} transform={`translate(${column.at} ${row.at}) rotate(${jitter(own, 2, 180)})`}>
      <circle r={r} className="thing m-painted" data-tone={toneOf(own, 4)} />
      <circle r={r - 4} className="thing-ring" />
      <circle r={r * 0.62} className="thing-ring" />
      <circle cx={r * 0.42} r={r * 0.16} className="thing m-steel" />
      <circle cx={-r * 0.45} cy={r * 0.1} r={r * 0.1} className="thing m-steel" />
    </g>
  }))

export const Shelf = ({ long, wide, seed }: Shape) => {
  const [x, y] = [-long / 2, -wide / 2 + 3]
  const deep = wide - 6
  return <>
    <Slab x={x} y={y} w={long} h={deep} m="dark" />
    {range(Math.floor((long - 8) / 13)).map((index) => {
      const height = deep * 0.42 + jitter(seed, index, 3)
      return <g key={index}>
        <Slab x={x + 5 + index * 13} y={y + 3} w={10 + jitter(seed, index + 40, 1.5)} h={height} r={1} m="painted" tone={toneOf(seed + index * 1.7, 4)} />
        <Slab x={x + 5 + index * 13} y={-y - 3 - height} w={10} h={height} r={1} m={toneOf(seed + index, 2) ? 'paper' : 'wood'} />
      </g>
    })}
    <path className="thing-frame-dark" d={`M${x} 0h${long}`} />
  </>
}
