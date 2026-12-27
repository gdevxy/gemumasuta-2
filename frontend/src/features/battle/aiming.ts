import type { Area, AreaKind, Battle, Combatant, Id } from '@/api/contract'
import { type AreaPlace, isCaught, SQUARE, type Spot } from '@/battleground'

/** An area that is still being placed. Only the game master sees it. */
export interface Aim {
  /** The one on the map that is being changed, or null for a new one. */
  id: Id | null
  name: string
  shape: AreaKind['shape']
  size: number
  width: number
  /** Whoever it comes from. Without anybody, it starts at `x` and `y`. */
  from: Id | null
  x: number
  y: number
  angle: number
  /** Until the first touch it follows the pointer. */
  settled: boolean
}

/** An area around somebody reaches to all sides, and the whole of it has to stay within the largest. */
export const largestOf = ({ shape }: Pick<Aim, 'shape'>) => (shape === 'AROUND' ? 15 : 40)
export const WIDEST_LINE = 40
const TURN = 5

/** Nothing is left to aim when the area or whoever it comes from is gone from the map. */
export const isStillThere = ({ id, from }: Aim, { areas, combatants }: Battle) =>
  (id === null || areas.some((area) => area.id === id)) && (from === null || combatants.some((one) => one.id === from))

export const isSentBySomebody = ({ shape }: Pick<Aim, 'shape'>) => shape === 'CONE' || shape === 'LINE' || shape === 'AROUND'

/** Points away from the nearer edge, so that a new cone is seen at once. */
const inward = (from: Combatant | undefined, width: number) => (from && from.x > width / 2 ? 180 : 0)

export const startAim = ({ name, shape, size, width }: AreaKind, { map, combatants }: Battle, from: Id | null): Aim => {
  const sender = combatants.find(({ id }) => id === from) ?? combatants[0]
  const middle = { x: Math.floor(map.width / 2), y: Math.floor(map.height / 2) }
  const start = shape === 'SQUARE' ? { x: middle.x - Math.floor(size / 2), y: middle.y - Math.floor(size / 2) } : middle
  return { id: null, name, shape, size, width, from: isSentBySomebody({ shape }) ? sender?.id ?? null : null, ...start, angle: inward(sender, map.width), settled: false }
}

export const aimAgain = (area: Area): Aim => ({ ...area, from: null, settled: true })

/** A cone or a line leaves a large creature at its edge, not in its middle. */
const edgeOf = ({ x, y, space }: Combatant, angle: number): Spot => {
  const direction = { x: Math.cos((angle * Math.PI) / 180), y: Math.sin((angle * Math.PI) / 180) }
  const reach = (space - 1) / 2 / Math.max(Math.abs(direction.x), Math.abs(direction.y))
  return { x: x + space / 2 + direction.x * reach, y: y + space / 2 + direction.y * reach }
}

export const placeOf = ({ shape, size, width, from, x, y, angle }: Aim, { combatants }: Battle): AreaPlace => {
  const sender = combatants.find(({ id }) => id === from)
  if (shape === 'AROUND') {
    const middle = sender ?? { x, y, space: 1 }
    return { shape: 'SQUARE', x: middle.x - size, y: middle.y - size, size: 2 * size + middle.space, width, angle: 0 }
  }
  return { shape, size, width, angle, ...(sender ? edgeOf(sender, angle) : { x, y }) }
}

const angleBetween = (from: Spot, to: Spot) => {
  const degrees = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI
  return (Math.round(degrees / TURN) * TURN + 360) % 360
}

const middleOf = ({ x, y, space }: Combatant): Spot => ({ x: x + space / 2, y: y + space / 2 })

const nearestTo = (spot: Spot, combatants: Combatant[]) => {
  const distance = (one: Combatant) => Math.hypot(middleOf(one).x - spot.x, middleOf(one).y - spot.y)
  return combatants.reduce<Combatant | undefined>((nearest, one) => (nearest && distance(nearest) <= distance(one) ? nearest : one), undefined)
}

/** Follows a point of the drawing: round and square ones lie down there, the others turn towards it. */
export const aimAt = (aim: Aim, drawn: Spot, { combatants }: Battle): Aim => {
  const spot = { x: drawn.x / SQUARE, y: drawn.y / SQUARE }
  if (aim.shape === 'CIRCLE') return { ...aim, x: Math.round(spot.x), y: Math.round(spot.y) }
  if (aim.shape === 'SQUARE') return { ...aim, x: Math.round(spot.x - aim.size / 2), y: Math.round(spot.y - aim.size / 2) }
  if (aim.shape === 'AROUND') return { ...aim, from: nearestTo(spot, combatants)?.id ?? aim.from }
  const sender = combatants.find(({ id }) => id === aim.from)
  return { ...aim, angle: angleBetween(sender ? middleOf(sender) : aim, spot) }
}

/** One step with an arrow key. */
export const nudge = (aim: Aim, step: Spot, { map, combatants }: Battle): Aim => {
  const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value))
  if (aim.shape === 'CONE' || aim.shape === 'LINE') return { ...aim, angle: (aim.angle + (step.x + step.y) * 3 * TURN + 360) % 360 }
  if (aim.shape === 'AROUND') {
    const at = combatants.findIndex(({ id }) => id === aim.from)
    return { ...aim, from: combatants[(at + step.x + step.y + combatants.length) % combatants.length]?.id ?? aim.from }
  }
  const lowest = aim.shape === 'SQUARE' ? 1 - aim.size : 0
  return { ...aim, x: between(lowest, aim.x + step.x, map.width), y: between(lowest, aim.y + step.y, map.height) }
}

/** A square grows around its middle. */
export const resize = (aim: Aim, size: number): Aim => {
  const shift = aim.shape === 'SQUARE' ? Math.floor(aim.size / 2) - Math.floor(size / 2) : 0
  return { ...aim, size, x: aim.x + shift, y: aim.y + shift }
}

/** Everybody inside, apart from whoever it comes from and those who are out already. */
export const caughtBy = (aim: Aim, battle: Battle) => {
  const place = placeOf(aim, battle)
  return battle.combatants.filter((one) => one.id !== aim.from && !one.out && isCaught(place, one))
}
