import { memo, useId, useMemo } from 'react'
import type { BattleMap } from '@/api/contract'
import { Region, SQUARE } from './geometry'
import { Ground } from './Ground'
import { Cover, Door, Lighting, Vehicle, Walls, Water } from './Pieces'

/** The still part of a map. Drawn on its own, so that moving a token never repaints it. */
export const Terrain = memo(function Terrain({ map }: { map: BattleMap }) {
  const id = useId()
  const { water, walls } = useMemo(() => ({
    water: Region.of(map.pieces, 'WATER'),
    walls: Region.of(map.pieces, 'WALL').without(Region.of(map.pieces, 'DOOR')),
  }), [map.pieces])

  return <svg viewBox={`0 0 ${map.width * SQUARE} ${map.height * SQUARE}`} className="map-layer map-terrain" aria-hidden="true">
    <Ground map={map} id={id} />
    <Water region={water} id={id} />
    {map.pieces.map((piece, index) => piece.kind === 'COVER' && <Cover key={index} piece={piece} />)}
    {map.pieces.map((piece, index) => piece.kind === 'VEHICLE' && <Vehicle key={index} piece={piece} map={map} />)}
    <Walls region={walls} id={id} />
    {map.pieces.map((piece, index) => piece.kind === 'DOOR' && <Door key={index} piece={piece} walls={walls} />)}
    <Lighting map={map} id={id} />
  </svg>
})
