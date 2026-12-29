import { between, type Chance, chanceOf } from './chance'

/** A box is drawn on a field of this size. */
export const BOX = { width: 44, height: 36 }

const MIDDLE = { x: BOX.width / 2, y: BOX.height / 2 }
const CORNERS = 96
const ROUND = 2 * Math.PI

type Spot = readonly [x: number, y: number]

const round = (value: number) => Math.round(value * 10) / 10
const at = ([x, y]: Spot) => `${round(x)} ${round(y)}`

/** Runs through the middle between every two spots, so that nothing has a corner. */
const softly = (spots: readonly Spot[]) => {
  const between2 = spots.map(([x, y], index): Spot => {
    const [nextX, nextY] = spots[(index + 1) % spots.length] ?? [x, y]
    return [(x + nextX) / 2, (y + nextY) / 2]
  })
  const [start] = between2
  if (!start) return ''
  return `M${at(start)}${spots.slice(1).map((spot, index) => `Q${at(spot)} ${at(between2[index + 1] ?? spot)}`).join('')}Q${at(spots[0] ?? start)} ${at(start)}Z`
}

/** Slow and quick waves around a circle. */
const wavesOf = (chance: Chance, paces: readonly number[]) => {
  const waves = paces.map((pace) => ({ pace, shift: chance() * ROUND, size: between(chance, 0.6, 1) }))
  return (angle: number) => waves.reduce((sum, { pace, shift, size }) => sum + Math.sin(angle * pace + shift) * size, 0) / waves.length
}

/** Blood follows the fibres of paper, so here and there it runs out further than the rest. */
const runsOf = (chance: Chance) => {
  const runs = Array.from({ length: 5 + Math.floor(chance() * 4) }, () => ({ angle: chance() * ROUND, far: between(chance, 0.08, 0.26), narrow: between(chance, 0.05, 0.12) }))
  return (angle: number) => runs.reduce((sum, { angle: middle, far, narrow }) => {
    const away = Math.abs(((angle - middle + 3 * Math.PI) % ROUND) - Math.PI)
    return sum + far * Math.exp(-((away / narrow) ** 2))
  }, 0)
}

const stainOf = (chance: Chance) => {
  const waves = wavesOf(chance, [2, 3, 5, 9])
  const fibres = wavesOf(chance, [17, 23, 31])
  const runs = runsOf(chance)
  const [aside, further] = [between(chance, 3, 6) * (chance() < 0.5 ? -1 : 1), between(chance, 1.5, 4) * (chance() < 0.5 ? -1 : 1)]
  const outline = (size: number, runsBy: number, rough: number) => softly(Array.from({ length: CORNERS }, (_, index): Spot => {
    const angle = (index / CORNERS) * ROUND
    const [across, down] = [Math.cos(angle), Math.sin(angle)]
    const nearlySquare = (Math.abs(across) ** 2.5 + Math.abs(down) ** 2.5) ** (-1 / 2.5)
    const reach = nearlySquare * size * (1 + 0.16 * waves(angle) + rough * fibres(angle) + runsBy * runs(angle))
    return [MIDDLE.x + aside + across * reach * MIDDLE.x, MIDDLE.y + further + down * reach * MIDDLE.y]
  }))
  return { wet: outline(0.9, 1.3, 0.05), body: outline(0.79, 1, 0.035), pool: outline(0.58, 0.2, 0.05) }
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
