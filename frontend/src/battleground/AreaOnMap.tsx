import type { Area, BattleMap } from '@/api/contract'
import { nameSpotOf, outlineOfArea, squaresOf } from './area'
import { Region, SQUARE, type Standing } from './geometry'

/** The squares that count, and over them the shape itself. */
export const AreaOnMap = ({ area, map, aiming = false, nameSize, people = [] }: { area: Omit<Area, 'id'>; map: BattleMap; aiming?: boolean; nameSize?: number; people?: Standing[] }) => {
  const squares = squaresOf(map, area)
  const spot = nameSize ? nameSpotOf(squares, people) : null
  return (
    <g className="map-area" data-aiming={aiming} aria-hidden="true">
      <path d={Region.of(squares.map((square) => ({ ...square, w: 1, h: 1 }))).fill} className="map-area-squares" />
      <path d={outlineOfArea(area)} className="map-area-shape" />
      {nameSize && spot && <text x={(spot.x + 0.5) * SQUARE} y={(spot.y + 0.5) * SQUARE + nameSize * 0.35} fontSize={nameSize} className="map-area-name">{area.name}</text>}
    </g>
  )
}
