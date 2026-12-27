import type { Area, BattleMap } from '@/api/contract'
import { SQUARE, type Spot, type Standing } from './geometry'
import { sightBetween } from './sight'

export type AreaPlace = Omit<Area, 'id' | 'name'>

const CLOSE_ENOUGH = 1e-6

const directionOf = ({ angle }: AreaPlace): Spot => ({ x: Math.cos((angle * Math.PI) / 180), y: Math.sin((angle * Math.PI) / 180) })

/** Along the grid a line covers whole squares, so it leans aside when its edges would cut through them. */
const leanOf = ({ x, y, width, angle }: AreaPlace) => {
  if (angle % 90 !== 0) return 0
  const edge = (angle % 180 === 0 ? y : x) - width / 2
  return Number.isInteger(edge) ? 0 : 0.5
}

/** A square belongs to an area when its middle does. Where a cone or a line starts is never part of it. */
const holdsMiddle = (area: AreaPlace, square: Spot) => {
  const [across, down] = [square.x + 0.5 - area.x, square.y + 0.5 - area.y]
  if (area.shape === 'CIRCLE') return Math.hypot(across, down) <= area.size + CLOSE_ENOUGH
  if (area.shape === 'SQUARE') return across > 0 && down > 0 && across < area.size && down < area.size
  const direction = directionOf(area)
  const along = across * direction.x + down * direction.y
  const aside = down * direction.x - across * direction.y
  if (along < CLOSE_ENOUGH || along > area.size + CLOSE_ENOUGH) return false
  return area.shape === 'CONE' ? Math.abs(aside) <= along / 2 + CLOSE_ENOUGH : Math.abs(aside - leanOf(area)) < area.width / 2 - CLOSE_ENOUGH
}

export const squaresOf = (map: Pick<BattleMap, 'width' | 'height'>, area: AreaPlace): Spot[] =>
  Array.from({ length: map.width * map.height }, (_, at) => ({ x: at % map.width, y: Math.floor(at / map.width) })).filter((square) => holdsMiddle(area, square))

/** Large ones are caught as soon as one of their squares is. */
export const isCaught = (area: AreaPlace, { x, y, space = 1 }: Standing) =>
  Array.from({ length: space * space }, (_, at) => ({ x: x + (at % space), y: y + Math.floor(at / space) })).some((square) => holdsMiddle(area, square))

/** The squares an area spreads from. A corner belongs to all four around it. */
const originsOf = (map: BattleMap, area: AreaPlace): Spot[] => {
  const middle = area.shape === 'SQUARE' ? { x: area.x + area.size / 2, y: area.y + area.size / 2 } : area
  const around = (at: number) => (Number.isInteger(at) ? [at - 1, at] : [Math.floor(at)])
  return around(middle.x).flatMap((x) => around(middle.y).map((y) => ({ x, y }))).filter(({ x, y }) => x >= 0 && y >= 0 && x < map.width && y < map.height)
}

/** The wall or closed door between somebody and where the area spreads from, or null when one way is open. */
export const wallBefore = (map: BattleMap, area: AreaPlace, one: Standing) => {
  const walls = originsOf(map, area).map((origin) => sightBetween(map, origin, one).blockedBy)
  return walls.every((wall) => wall !== null) ? walls[0] ?? null : null
}

const pathThrough = (points: Spot[]) => `M${points.map(({ x, y }) => `${(x * SQUARE).toFixed(1)} ${(y * SQUARE).toFixed(1)}`).join('L')}Z`

/** The true shape, apart from the squares that count. */
export const outlineOfArea = (area: AreaPlace) => {
  const { shape, x, y, size, width } = area
  if (shape === 'CIRCLE') {
    const radius = size * SQUARE
    return `M${x * SQUARE - radius} ${y * SQUARE}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0Z`
  }
  if (shape === 'SQUARE') return pathThrough([{ x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size }])
  const direction = directionOf(area)
  const at = (along: number, aside: number) => ({ x: x + along * direction.x - aside * direction.y, y: y + along * direction.y + aside * direction.x })
  const reach = size + 0.5
  if (shape === 'CONE') return pathThrough([{ x, y }, at(reach, -reach / 2), at(reach, reach / 2)])
  const [left, right] = [leanOf(area) - width / 2, leanOf(area) + width / 2]
  return pathThrough([at(0.5, left), at(reach, left), at(reach, right), at(0.5, right)])
}

/** The smallest block around the squares that count, or null when it lies beside the map. */
export const blockAround = (squares: Spot[]) => {
  if (squares.length === 0) return null
  const [columns, rows] = [squares.map(({ x }) => x), squares.map(({ y }) => y)]
  const [x, y] = [Math.min(...columns), Math.min(...rows)]
  return { x, y, w: Math.max(...columns) - x + 1, h: Math.max(...rows) - y + 1 }
}

const NAME_REACH = 2

/** Near the middle, but away from everybody and the names below them. */
export const nameSpotOf = (squares: Spot[], people: Standing[]) => {
  const block = blockAround(squares)
  if (!block) return null
  const middle = { x: block.x + (block.w - 1) / 2, y: block.y + (block.h - 1) / 2 }
  const crowd = (spot: Spot) => people.filter(({ x, y, space = 1 }) =>
    spot.x > x - 1 - NAME_REACH && spot.x < x + space + NAME_REACH && spot.y >= y - 1 && spot.y <= y + space).length
  const cost = (spot: Spot) => crowd(spot) * 100 + Math.hypot(spot.x - middle.x, spot.y - middle.y)
  return squares.reduce((best, spot) => (cost(spot) < cost(best) ? spot : best))
}
