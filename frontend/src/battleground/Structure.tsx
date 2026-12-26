import type { Piece } from '@/api/contract'
import { drawnBox, type Region, SQUARE } from './geometry'
import { cellsAlong, range } from './drawings/parts'
import { Splinters } from './drawings'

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
  <path d={region.fill} className="map-wall" />
  <g clipPath={`url(#${id}-walls)`}>
    <path d={region.shadedEdges} className="map-wall-shaded" />
    <path d={region.litEdges} className="map-wall-lit" />
  </g>
</g>

/** Takes the place of the wall around it. */
export const isSetIn = ({ thing }: Piece) => thing === 'WINDOW' || thing === 'FENCE' || thing === 'PALISADE'

export const runsAcross = ({ x, y, w, h }: Piece, walls: Region) => {
  if (w !== h) return w > h
  return walls.has(x - 1, y) || walls.has(x + w, y) || !(walls.has(x, y - 1) || walls.has(x, y + h))
}

/** Draws something set into a wall, as if the wall always ran from left to right. */
const InWall = ({ piece, walls, children }: { piece: Piece; walls: Region; children: (long: number, deep: number) => React.ReactNode }) => {
  const { x, y, width, height } = drawnBox(piece)
  const across = runsAcross(piece, walls)
  return <g transform={across ? `translate(${x} ${y})` : `translate(${x + width} ${y}) rotate(90)`}>
    {across ? children(width, height) : children(height, width)}
  </g>
}

const LEAF = 11

const Leaf = ({ long, gate }: { long: number; gate: boolean }) => <>
  <rect y={-LEAF / 2} width={long} height={LEAF} rx="2" className="map-door" />
  {gate
    ? <path d={range(Math.floor(long / 12)).map((bar) => `M${6 + bar * 12} ${-LEAF / 2}v${LEAF}`).join('')} className="map-door-split" />
    : <circle cx={long - 8} r="2.5" className="map-door-handle" />}
</>

const Lock = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`} className="map-lock">
  <circle r="13" />
  <path d="M-4 -1v-3a4 4 0 0 1 8 0v3M-6 -1h12v8h-12Z" />
</g>

export const Door = ({ piece, walls }: { piece: Piece; walls: Region }) => (
  <InWall piece={piece} walls={walls}>
    {(long, deep) => {
      const gate = piece.thing === 'GATE' || piece.thing === 'PORTCULLIS'
      const double = long >= SQUARE * 2
      const leaf = (double ? long / 2 : long) - 6
      const turned = piece.state === 'OPEN' ? 82 : 0
      return <>
        <rect width={long} height={deep} className="map-threshold" data-gate={gate} />
        {piece.state === 'BROKEN'
          ? <g transform={`translate(${long / 2} ${deep / 2 + 8})`}><Splinters long={long} wide={deep} seed={piece.x + piece.y} m={gate ? 'steel' : 'wood'} /></g>
          : <>
            <g className="map-leaf" transform={`translate(4 ${deep / 2}) rotate(${turned})`}><Leaf long={leaf} gate={gate} /></g>
            {double && <g className="map-leaf" transform={`translate(${long - 4} ${deep / 2}) scale(-1 1) rotate(${turned})`}><Leaf long={leaf} gate={gate} /></g>}
          </>}
        <path d={`M3 ${deep / 2 - 14}v28M${long - 3} ${deep / 2 - 14}v28`} className="map-jamb" />
        {piece.state === 'LOCKED' && <Lock x={long / 2} y={deep / 2} />}
      </>
    }}
  </InWall>
)

export const Window = ({ piece, walls }: { piece: Piece; walls: Region }) => (
  <InWall piece={piece} walls={walls}>
    {(long, deep) => <>
      <rect width={long} height={deep} className="map-sill" />
      {piece.state === 'BROKEN'
        ? <g transform={`translate(${long / 2} ${deep / 2})`}><Splinters long={long} wide={deep} seed={piece.x + piece.y} m="glass" /></g>
        : <>
          <rect x="3" y={deep / 2 - 8} width={long - 6} height="16" rx="1" className="map-pane" />
          <path d={cellsAlong(long, SQUARE).map(({ at, size }) => `M${long / 2 + at - size * 0.25} ${deep / 2 + 5}l9 -10`).join('')} className="map-pane-shine" />
        </>}
      <path d={`M2 ${deep / 2 - 13}v26M${long - 2} ${deep / 2 - 13}v26`} className="map-jamb" />
    </>}
  </InWall>
)

export const Fence = ({ piece, walls }: { piece: Piece; walls: Region }) => (
  <InWall piece={piece} walls={walls}>
    {(long, deep) => piece.state === 'BROKEN'
      ? <g transform={`translate(${long / 2} ${deep / 2})`}><Splinters long={long} wide={deep} seed={piece.x + piece.y} m={piece.thing === 'PALISADE' ? 'wood' : 'steel'} /></g>
      : piece.thing === 'PALISADE'
        ? <g transform={`translate(0 ${deep / 2})`}>{cellsAlong(long, 13).map(({ index, at }) => <circle key={index} cx={long / 2 + at} r="7" className="thing m-wood" data-tone={index % 3} />)}</g>
        : <g transform={`translate(0 ${deep / 2})`}>
        <path d={`M0 0H${long}`} className="map-fence-shadow" transform="translate(5 8)" />
        <path d={range(Math.floor(long / 9)).map((link) => `M${link * 9} -5l9 10M${link * 9} 5l9 -10`).join('')} className="map-mesh" />
        <path d={`M0 -5H${long}M0 5H${long}`} className="map-mesh" />
        <path d={range(Math.floor(long / SQUARE) + 1).map((post) => `M${Math.min(long - 4, Math.max(4, post * SQUARE))} 0h.01`).join('')} className="map-post" />
      </g>}
  </InWall>
)
