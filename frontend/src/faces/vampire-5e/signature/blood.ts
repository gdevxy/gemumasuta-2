import { between, type Chance, chanceOf } from './chance'

/** A box is drawn on a field of this size. */
export const BOX = { width: 44, height: 36 }

const MIDDLE = { x: BOX.width / 2, y: BOX.height / 2 }
const CORNERS = 48
const ROUND = 2 * Math.PI

type Spot = readonly [x: number, y: number]

const round = (value: number) => Math.round(value * 10) / 10
const at = ([x, y]: Spot) => `${round(x)} ${round(y)}`

/** Runs through the middle between every two spots, so that nothing has a corner. */
const softly = (spots: readonly Spot[]) => {
  const halfway = spots.map(([x, y], index): Spot => {
    const [nextX, nextY] = spots[(index + 1) % spots.length] ?? [x, y]
    return [(x + nextX) / 2, (y + nextY) / 2]
  })
  const [start] = halfway
  if (!start) return ''
  return `M${at(start)}${spots.slice(1).map((spot, index) => `Q${at(spot)} ${at(halfway[index + 1] ?? spot)}`).join('')}Q${at(spots[0] ?? start)} ${at(start)}Z`
}

/** Slow and quick waves around a circle. */
const wavesOf = (chance: Chance, paces: readonly number[]) => {
  const waves = paces.map((pace) => ({ pace, shift: chance() * ROUND, size: between(chance, 0.6, 1) }))
  return (angle: number) => waves.reduce((sum, { pace, shift, size }) => sum + Math.sin(angle * pace + shift) * size, 0) / waves.length
}

/** Paper is laid in lines, and blood creeps along them further than across. */
const fingerOf = (chance: Chance, reachAt: (angle: number) => Spot) => {
  const angle = between(chance, -0.75, 0.75) + (chance() < 0.5 ? 0 : Math.PI)
  const [x, y] = reachAt(angle)
  const [far, thick, bend] = [between(chance, 2.5, 7) * Math.sign(Math.cos(angle)), between(chance, 0.5, 1.1), between(chance, -0.8, 0.8)]
  const root = x - Math.sign(far) * 4
  return `M${at([root, y - thick * 1.6])}Q${at([x, y - thick])} ${at([x + far, y + bend])}Q${at([x, y + thick])} ${at([root, y + thick * 1.6])}Z`
}

const dropOf = (chance: Chance, reachAt: (angle: number) => Spot) => {
  const angle = chance() * ROUND
  const [x, y] = reachAt(angle)
  return { x: round(x + Math.cos(angle) * between(chance, 2.5, 4.5)), y: round(y + Math.sin(angle) * between(chance, 1.5, 3)), size: round(between(chance, 0.5, 1)) }
}

const stainOf = (chance: Chance) => {
  const waves = wavesOf(chance, [2, 3, 4, 6])
  const [aside, further] = [between(chance, 3, 7) * (chance() < 0.5 ? -1 : 1), between(chance, 1.5, 4) * (chance() < 0.5 ? -1 : 1)]
  const [long, high] = [between(chance, 0.72, 0.84), between(chance, 0.7, 0.86)]
  const reachAt = (angle: number): Spot => {
    const reach = 1 + 0.3 * waves(angle)
    return [MIDDLE.x + aside + Math.cos(angle) * reach * long * MIDDLE.x, MIDDLE.y + further + Math.sin(angle) * reach * high * MIDDLE.y]
  }
  return {
    body: softly(Array.from({ length: CORNERS }, (_, index) => reachAt((index / CORNERS) * ROUND))),
    core: { x: round(MIDDLE.x + aside * 1.2), y: round(MIDDLE.y + further * 1.2) },
    fingers: Array.from({ length: 7 }, () => fingerOf(chance, reachAt)).join(''),
    drops: Array.from({ length: Math.floor(chance() * 3) }, () => dropOf(chance, reachAt)),
    seed: Math.floor(chance() * 900),
  }
}

/** Drawn as a thin leaf, because a scratch begins and ends in nothing. */
const scratchOf = (chance: Chance) => {
  const from: Spot = [between(chance, 3, 7), between(chance, 28, 33)]
  const to: Spot = [between(chance, 37, 41), between(chance, 3, 8)]
  const STEPS = 7
  const spots = Array.from({ length: STEPS + 1 }, (_, index): Spot => {
    const share = index / STEPS
    const loose = index === 0 || index === STEPS ? 0 : between(chance, -1, 1)
    return [from[0] + (to[0] - from[0]) * share + loose * 0.7, from[1] + (to[1] - from[1]) * share + loose]
  })
  const wide = (index: number) => 1.35 * Math.sin((index / STEPS) * Math.PI) ** 0.6
  const sideOf = (side: 1 | -1) => spots.map(([x, y], index): Spot => [x + side * wide(index) * 0.62, y + side * wide(index) * 0.78])
  return {
    line: `M${spots.map(at).join('L')}`,
    cut: `M${[...sideOf(1), ...sideOf(-1).toReversed()].map(at).join('L')}Z`,
    beside: `M${at([from[0] + between(chance, 5, 8), from[1] + between(chance, -1, 1)])}L${at([to[0] - between(chance, 4, 9), to[1] + between(chance, 5, 7)])}`,
  }
}

export interface Blood { scratch: ReturnType<typeof scratchOf>; stain: ReturnType<typeof stainOf> }

const known = new Map<string, Blood>()

/** How a box bleeds. Every box has its own way, and keeps it. */
export function bloodOf(box: string): Blood {
  const before = known.get(box)
  if (before) return before
  const chance = chanceOf(box)
  const blood = { scratch: scratchOf(chance), stain: stainOf(chance) }
  known.set(box, blood)
  return blood
}
