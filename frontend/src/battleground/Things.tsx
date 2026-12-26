import type { BattleMap, Piece } from '@/api/contract'
import { drawnBox, SQUARE } from './geometry'
import { modelOf } from './models'
import { lookOf, Splinters } from './drawings'

const MARGIN = 4

export const seedOf = ({ variant, x, y }: Piece) => (variant ?? x * 3 + y * 7) + 1

/** Vehicles look towards the middle of the map, everything else lies along its longer side. */
export const headingOf = (piece: Piece, map: Pick<BattleMap, 'width' | 'height'>) => {
  const across = piece.w >= piece.h
  if (piece.kind !== 'VEHICLE') return across ? 0 : 90
  if (across) return piece.x + piece.w / 2 <= map.width / 2 ? 0 : 180
  return piece.y + piece.h / 2 <= map.height / 2 ? 90 : 270
}

export const placeOf = (piece: Piece, map: Pick<BattleMap, 'width' | 'height'>) => {
  const { x, y, width, height } = drawnBox(piece)
  return {
    long: Math.max(width, height) - MARGIN * 2,
    wide: Math.min(width, height) - MARGIN * 2,
    seed: seedOf(piece),
    transform: `translate(${x + width / 2} ${y + height / 2}) rotate(${headingOf(piece, map)})`,
  }
}

const Scorch = ({ piece, id }: { piece: Piece; id: string }) => {
  const { x, y, width, height } = drawnBox(piece)
  return <ellipse cx={x + width / 2} cy={y + height / 2} rx={width / 2 + SQUARE * 0.7} ry={height / 2 + SQUARE * 0.7} fill={`url(#${id}-scorch)`} className="map-scorch" />
}

export const ThingView = ({ piece, map, id }: { piece: Piece; map: Pick<BattleMap, 'width' | 'height'>; id: string }) => {
  const look = lookOf(modelOf(piece).thing)
  if (!look) return null
  const { transform, ...shape } = placeOf(piece, map)
  const { x, y, width, height } = drawnBox(piece)
  const destroyed = piece.state === 'BROKEN'
  const box = { x: x + MARGIN, y: y + MARGIN, width: width - MARGIN * 2, height: height - MARGIN * 2 }
  return <g data-state={piece.state} className="map-thing">
    {(destroyed || piece.state === 'BURNING') && <Scorch piece={piece} id={id} />}
    {destroyed && piece.kind === 'COVER'
      ? <g transform={transform}><Splinters {...shape} m={look.leaves} /></g>
      : <>
        <g transform={transform}>{look.draw(shape)}</g>
        {!look.round && <rect {...box} rx="4" fill={`url(#${id}-sheen)`} className="map-sheen" />}
        {destroyed && <g transform={transform}><Splinters long={shape.long * 0.7} wide={shape.wide} seed={shape.seed} m={look.leaves} /></g>}
      </>}
    {piece.state === 'ABSENT' && <rect {...box} rx="6" className="map-absent" />}
  </g>
}

/** What a thing blots out below it. Blurred together with all others, so that neighbours share one soft shadow. */
export const shadowOf = (piece: Piece) => {
  if (piece.state === 'ABSENT' || (piece.state === 'BROKEN' && piece.kind === 'COVER')) return ''
  const { x, y, width, height } = drawnBox(piece)
  const inset = lookOf(modelOf(piece).thing)?.round ? 9 : 5
  return `M${x + inset} ${y + inset}h${width - inset * 2}v${height - inset * 2}h${inset * 2 - width}Z`
}
