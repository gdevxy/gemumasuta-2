import { type BufferGeometry, ExtrudeGeometry, Shape as Outline } from 'three'
import type { Thing } from '@/api/contract'
import type { Chance, Kit, Part } from './kit'

/** Which age a map belongs to. */
export type Era = 'modern' | 'fantastic'

/** What a builder has to fill, in squares. The longer side runs along x. */
export interface Space { long: number; wide: number; chance: Chance; era?: Era }

type Build = (kit: Kit, space: Space) => void

const OAK = ['#8a6238', '#7a5330', '#96703f', '#6d4a2b'] as const
const DARK_OAK = ['#59391f', '#4c301b', '#654426'] as const
const IRON = '#4b4d50'
const STEEL = '#a4adb2'
const BRASS = '#b58a3c'
const STONE = ['#8f8a80', '#7d7a74', '#9c968a'] as const
const CLOTHS = ['#7d2f2a', '#2f4a63', '#6b6a3a', '#5a3a5c', '#8a6a35'] as const
const PAINTS = ['#a5462f', '#2f6d8c', '#5b7a4a', '#b5852c', '#6f7678'] as const
const CARS = ['#8f2f22', '#33506a', '#b9bdb6', '#22272b', '#a98a3a', '#3e5a48'] as const

const pick = <T,>(items: readonly T[], chance: Chance) => items[Math.floor(chance(0, items.length - 0.001))] as T
const times = (count: number, build: (index: number) => void) => { for (let index = 0; index < count; index++) build(index) }
/** The middles of equal parts of a length, each about as long as wished. */
export const along = (length: number, wished: number) => {
  const count = Math.max(1, Math.round(length / wished))
  const size = length / count
  return Array.from({ length: count }, (_, index) => ({ at: -length / 2 + (index + 0.5) * size, size }))
}
const over = ({ long, wide }: Space, wished: number, build: (x: number, z: number, w: number, d: number) => void) => {
  for (const column of along(long, wished)) for (const row of along(wide, wished)) build(column.at, row.at, column.size, row.size)
}

const crate = (kit: Kit, x: number, z: number, side: number, chance: Chance, y = 0) => kit.within(x, z, chance(-7, 7), () => {
  const high = side * chance(0.8, 0.95)
  kit.box(side * 0.94, high, side * 0.94, { at: [0, high / 2, 0], color: '#5d4123', of: 'wood' })
  const plank = side / 5
  times(5, (index) => kit.box(side * 0.99, 0.045, plank * 0.9, { at: [0, high, -side / 2 + plank * (index + 0.5)], color: pick(OAK, chance), of: 'wood' }, 0.012))
  for (const edge of [-1, 1]) {
    kit.box(side * 0.13, 0.06, side, { at: [edge * side * 0.435, high + 0.035, 0], color: '#6f4d2b', of: 'wood' }, 0.015)
    kit.box(side, 0.06, side * 0.13, { at: [0, high + 0.03, edge * side * 0.435], color: '#6f4d2b', of: 'wood' }, 0.015)
    for (const corner of [-1, 1]) kit.rod(0.018, 0.02, { at: [edge * side * 0.435, high + 0.072, corner * side * 0.435], color: IRON, of: 'metal' }, { sides: 6 })
  }
  kit.box(side * 1.05, 0.05, side * 0.12, { at: [0, high + 0.03, 0], turn: [0, 0.72, 0], color: '#7d5932', of: 'wood' }, 0.012)
}, y)

const barrel = (kit: Kit, x: number, z: number, radius: number, chance: Chance, steel = false) => kit.within(x, z, chance(0, 360), () => {
  const high = radius * 2.1
  if (steel) {
    const color = pick(PAINTS, chance)
    kit.rod(radius, high, { at: [0, high / 2, 0], color, of: 'painted' }, { sides: 26 })
    for (const at of [0.02, 0.35, 0.68, 1]) kit.ring(radius, 0.018, { at: [0, high * at, 0], turn: [Math.PI / 2, 0, 0], color, of: 'metal' })
    kit.rod(0.05, 0.03, { at: [radius * 0.55, high + 0.01, 0], color: IRON, of: 'metal' })
    return
  }
  kit.rod(radius * 0.86, high / 2, { at: [0, high / 4, 0], color: '#6d4a2b', of: 'wood' }, { top: radius, sides: 22 })
  kit.rod(radius, high / 2, { at: [0, high * 0.75, 0], color: '#6d4a2b', of: 'wood' }, { top: radius * 0.86, sides: 22 })
  kit.rod(radius * 0.76, 0.02, { at: [0, high - 0.02, 0], color: '#3c2716', of: 'wood' }, { sides: 22 })
  times(5, (index) => {
    const at = (-1 + (index + 0.5) * 0.4) * radius * 0.74
    kit.box(Math.sqrt((radius * 0.74) ** 2 - at ** 2) * 1.98, 0.035, radius * 0.27, { at: [0, high, at], color: pick(OAK, chance), of: 'wood' }, 0.01)
  })
  for (const [at, size] of [[0.12, 0.92], [0.33, 0.99], [0.67, 0.99], [0.95, 0.885]] as const) kit.ring(radius * size, 0.021, { at: [0, high * at, 0], turn: [Math.PI / 2, 0, 0], color: IRON, of: 'metal' })
})

const tabletop = (kit: Kit, { long, wide, chance }: Space, high: number, colors: readonly string[] = OAK) => {
  for (const { at, size } of along(wide, 0.24)) kit.box(long * chance(0.985, 1), 0.07, size * 0.97, { at: [0, high, at], color: pick(colors, chance), of: 'wood' }, 0.012)
  for (const x of [-1, 1]) {
    kit.box(0.1, 0.05, wide * 0.94, { at: [x * long * 0.4, high - 0.055, 0], color: '#4c301b', of: 'wood' })
    for (const z of [-1, 1]) kit.box(0.11, high, 0.11, { at: [x * (long / 2 - 0.12), high / 2 - 0.03, z * (wide / 2 - 0.12)], color: '#4c301b', of: 'wood' })
  }
}

const mug = (kit: Kit, x: number, y: number, z: number, chance: Chance) => {
  kit.rod(0.055, 0.12, { at: [x, y + 0.06, z], color: pick(['#7a5330', '#8d8f8e', '#6b4a30'], chance), of: 'metal' })
  kit.rod(0.044, 0.01, { at: [x, y + 0.121, z], color: '#d8c48a', of: 'paper' })
}
const plate = (kit: Kit, x: number, y: number, z: number, chance: Chance) => {
  kit.rod(0.125, 0.02, { at: [x, y + 0.01, z], color: '#8f8b82', of: 'metal' }, { top: 0.145, sides: 18 })
  kit.lump([0.07, 0.04, 0.05], { at: [x, y + 0.04, z], color: pick(['#8a4f25', '#a8733a', '#5d2f1c'], chance), of: 'stone' }, { chance })
}
const paper = (kit: Kit, x: number, y: number, z: number, chance: Chance) =>
  kit.box(0.2, 0.008, 0.27, { at: [x, y, z], turn: [0, chance(-0.7, 0.7), 0], color: pick(['#d9d4c0', '#cfc6a8', '#e4e2d8'], chance), of: 'paper' }, 0)
const books = (kit: Kit, x: number, y: number, z: number, chance: Chance) => times(Math.round(chance(1, 3)), (index) =>
  kit.box(0.2, 0.05, 0.27, { at: [x, y + 0.025 + index * 0.05, z], turn: [0, chance(-0.5, 0.5), 0], color: pick(CLOTHS, chance), of: 'cloth' }, 0.01))
const candle = (kit: Kit, x: number, y: number, z: number, high: number) => {
  kit.rod(0.035, high, { at: [x, y + high / 2, z], color: '#e6dcc0', of: 'paper' })
  kit.lump([0.018, 0.045, 0.018], { at: [x, y + high + 0.04, z], color: '#ffb347', glow: 9 }, { chance: () => 0 })
}

const leaves = (kit: Kit, { x, z, y, radius, colors, chance }: { x: number; z: number; y: number; radius: number; colors: readonly string[]; chance: Chance }) => {
  const count = Math.round(420 * radius * radius + 90)
  times(count, () => {
    const [angle, out, up] = [chance(0, Math.PI * 2), Math.sqrt(chance()) * radius, chance()]
    const dome = Math.sqrt(Math.max(0, 1 - (out / radius) ** 2))
    const size = chance(0.05, 0.115) * Math.min(1.3, 0.6 + radius * 0.5)
    kit.lump([size, size * 0.34, size * 0.72], {
      at: [x + Math.cos(angle) * out, y + dome * radius * 0.75 * (0.45 + up * 0.55), z + Math.sin(angle) * out],
      turn: [chance(-0.7, 0.7), chance(0, 6.3), chance(-0.7, 0.7)], color: pick(colors, chance), of: 'leaf',
    }, { chance, detail: 0, rough: 0.25 })
  })
}
const GREENS = ['#3d5c22', '#4b6b28', '#2f4d1d', '#5b7a30', '#456324'] as const
const NEEDLES = ['#24452b', '#2d5233', '#1c3a25', '#345a36'] as const

const stones = (kit: Kit, space: Space, { color = STONE, big = 0.3, many = 9 }: { color?: readonly string[]; big?: number; many?: number }) => {
  const { long, wide, chance } = space
  times(Math.round(many * long * wide), () => {
    const size = big * chance(0.25, 1) ** 1.4
    kit.lump([size, size * chance(0.5, 0.8), size * chance(0.7, 1)], {
      at: [chance(-0.5, 0.5) * (long - size), size * 0.3, chance(-0.5, 0.5) * (wide - size)], turn: [chance(0, 3), chance(0, 6), 0], color: pick(color, chance), of: 'stone',
    }, { chance, rough: 0.24 })
  })
}

/** A side view, given as points along x and y, made as thick as the thing is wide. */
const profile = (points: [number, number][], thick: number, round = 0.03): BufferGeometry => {
  const outline = new Outline()
  points.forEach(([x, y], index) => (index === 0 ? outline.moveTo(x, y) : outline.lineTo(x, y)))
  const shape = new ExtrudeGeometry(outline, { depth: thick - round * 2, bevelEnabled: true, bevelSize: round, bevelThickness: round, bevelSegments: 2 })
  shape.translate(0, 0, -thick / 2 + round)
  return shape
}

const wheel = (kit: Kit, x: number, z: number, radius: number) => {
  kit.rod(radius, 0.2, { at: [x, radius, z], turn: [Math.PI / 2, 0, 0], color: '#15171a', of: 'cloth' }, { sides: 20 })
  kit.rod(radius * 0.55, 0.21, { at: [x, radius, z], turn: [Math.PI / 2, 0, 0], color: '#8d9498', of: 'metal' })
}
const headlights = (kit: Kit, long: number, wide: number, high: number) => {
  for (const side of [-1, 1]) {
    kit.box(0.06, 0.1, 0.24, { at: [long / 2 - 0.05, high, side * wide * 0.36], color: '#ffe9c4', glow: 2.2 })
    kit.box(0.05, 0.08, 0.26, { at: [-long / 2 + 0.05, high, side * wide * 0.36], color: '#ff3620', glow: 1.6 })
  }
}
const spokes = (kit: Kit, x: number, z: number, radius: number) => {
  kit.ring(radius, 0.05, { at: [x, radius, z], color: '#59391f', of: 'wood' })
  kit.rod(0.08, 0.16, { at: [x, radius, z], turn: [Math.PI / 2, 0, 0], color: IRON, of: 'metal' })
  times(4, (index) => kit.box(radius * 2, 0.045, 0.05, { at: [x, radius, z], turn: [0, 0, (index * Math.PI) / 4], color: '#6d4a2b', of: 'wood' }))
}

const shelf: Build = (kit, { long, wide, chance }) => {
  const high = 1.05
  for (const z of [-1, 1]) for (const { at } of along(long, 1)) kit.box(0.05, high, 0.05, { at: [at, high / 2, z * (wide / 2 - 0.06)], color: '#5b6a72', of: 'metal' })
  kit.box(long, 0.04, wide * 0.92, { at: [0, high - 0.12, 0], color: '#6f7d84', of: 'metal' })
  let x = -long / 2 + 0.05
  while (x < long / 2 - 0.2) {
    const size = Math.min(chance(0.24, 0.5), long / 2 - x)
    if (chance() > 0.14) kit.box(size * 0.92, chance(0.16, 0.36), wide * chance(0.55, 0.8), { at: [x + size / 2, high + 0.05, chance(-0.05, 0.05)], turn: [0, chance(-0.08, 0.08), 0], color: pick(['#a07a4d', '#8c6a42', '#b08a5a', '#5a7685', '#8a8f8c'], chance), of: 'paper' })
    x += size
  }
}

const car = (kit: Kit, { long, wide, chance }: Space, van = false) => {
  const color = pick(CARS, chance)
  const body = Math.min(wide * 0.92, long * 0.5)
  const [l, h] = [long / 2 - 0.08, van ? 0.62 : 0.5]
  const lower: [number, number][] = [[-l, 0.24], [-l, h], [-l + 0.12, h + 0.06], [l - 0.7, h + 0.05], [l - 0.12, h - 0.06], [l, h - 0.18], [l, 0.24]]
  kit.add(profile(lower, body, 0.07), { color, of: 'painted' })
  const roof: [number, number][] = van
    ? [[-l + 0.05, h], [-l + 0.12, h + 0.62], [l - 1.05, h + 0.62], [l - 0.55, h]]
    : [[-l + 0.38, h], [-l + 0.85, h + 0.38], [l - 1.62, h + 0.38], [l - 1.0, h]]
  kit.add(profile(roof, body * 0.86, 0.08), { color: '#10171c', of: 'glass' })
  const top = van ? { from: -l + 0.16, to: l - 1.12, y: h + 0.65 } : { from: -l + 0.92, to: l - 1.68, y: h + 0.42 }
  kit.box(top.to - top.from, 0.07, body * 0.82, { at: [(top.from + top.to) / 2, top.y, 0], color, of: 'painted' }, 0.03)
  for (const side of [-1, 1]) {
    for (const x of [-l + 0.68, l - 0.72]) wheel(kit, x, side * (body / 2 - 0.05), 0.25)
    kit.box(0.14, 0.09, 0.16, { at: [l - 1.2, h + 0.1, side * (body / 2 + 0.05)], color, of: 'painted' }, 0.04)
    kit.box(0.02, 0.02, body * 0.9, { at: [side > 0 ? l - 1.02 : -l + 0.42, h + 0.075, 0], color: '#0c0e10' }, 0)
  }
  kit.box(0.08, 0.14, body * 0.96, { at: [l, 0.32, 0], color: '#2a2e31', of: 'metal' })
  headlights(kit, long - 0.06, body, 0.4)
}

export const BUILDS: Partial<Record<Thing, Build>> = {
  CRATE: (kit, space) => over(space, 0.95, (x, z, w, d) => {
    const side = Math.min(w, d) * 0.92
    crate(kit, x, z, side, space.chance)
    if (space.chance() > 0.72) crate(kit, x, z, side * 0.66, space.chance, side * 0.9)
  }),
  CONTAINER: (kit, { long, wide, chance }) => {
    const color = pick(PAINTS, chance)
    kit.box(long, 1.2, wide, { at: [0, 0.6, 0], color }, 0.03)
    for (const { at } of along(long - 0.2, 0.24)) kit.box(0.12, 0.05, wide - 0.24, { at: [at, 1.21, 0], color }, 0.02)
    for (const side of [-1, 1]) {
      kit.box(long, 0.1, 0.1, { at: [0, 1.22, side * (wide / 2 - 0.05)], color }, 0.015)
      kit.box(0.1, 0.1, wide, { at: [side * (long / 2 - 0.05), 1.22, 0], color }, 0.015)
      for (const end of [-1, 1]) kit.box(0.17, 0.12, 0.17, { at: [end * (long / 2 - 0.08), 1.24, side * (wide / 2 - 0.08)], color: '#33393c', of: 'metal' })
    }
  },
  BARREL: (kit, space) => over(space, 0.9, (x, z, w, d) => barrel(kit, x, z, Math.min(w, d) * 0.41, space.chance, space.era === 'modern' && space.chance() > 0.35)),
  BARRIER: (kit, { long, wide }) => {
    for (const { at, size } of along(long, 1.5)) {
      kit.add(profile([[-0.3, 0], [-0.26, 0.14], [-0.11, 0.32], [-0.08, 0.75], [0.08, 0.75], [0.11, 0.32], [0.26, 0.14], [0.3, 0]], size * 0.97, 0.02), { at: [at, 0, 0], turn: [0, Math.PI / 2, 0], color: '#a7a69d', of: 'stone' })
      for (const stripe of [-0.3, 0, 0.3]) kit.box(0.12, 0.02, 0.17, { at: [at + stripe * size, 0.755, 0], turn: [0, 0.5, 0], color: '#c98a1f' }, 0)
    }
    if (wide > 1.2) kit.box(long, 0.05, 0.05, { at: [0, 0.5, wide / 3], color: STEEL, of: 'metal' })
  },
  RUBBLE: (kit, space) => stones(kit, space, { many: 24 }),
  DESK: (kit, { long, wide, chance }) => {
    kit.box(long, 0.06, wide * 0.8, { at: [0, 0.62, 0], color: '#8d7657', of: 'wood' })
    for (const side of [-1, 1]) kit.box(0.34, 0.6, wide * 0.7, { at: [side * (long / 2 - 0.2), 0.3, 0], color: '#51585c', of: 'metal' })
    for (const { at } of along(long, 1.8)) {
      kit.box(0.52, 0.32, 0.03, { at: [at, 0.86, -wide * 0.2], turn: [-0.25, 0, 0], color: '#0d1417', of: 'glass' })
      kit.box(0.48, 0.02, 0.28, { at: [at, 0.98, -wide * 0.14], turn: [1.2, 0, 0], color: '#7fd8e8', glow: 0.7 }, 0)
      kit.box(0.42, 0.025, 0.15, { at: [at, 0.665, wide * 0.1], color: '#2a3033' })
      if (chance() > 0.5) books(kit, at - 0.6, 0.65, chance(-0.05, 0.1), chance)
      paper(kit, at + chance(0.35, 0.5), 0.66, chance(-0.1, 0.15), chance)
      mug(kit, at - 0.42, 0.65, chance(-0.1, 0.15), chance)
    }
    kit.box(0.4, 0.09, 0.4, { at: [chance(-0.2, 0.2), 0.42, wide / 2 - 0.05], turn: [0, chance(-0.5, 0.5), 0], color: '#2f3b41', of: 'cloth' }, 0.05)
  },
  TABLE: (kit, space) => {
    const { long, wide, chance } = space
    const round = Math.abs(long - wide) < 0.3 && long < 2.4
    const top = Math.min(wide * 0.62, 1.3)
    if (round) {
      const radius = long * 0.34
      kit.rod(radius, 0.07, { at: [0, 0.6, 0], color: pick(OAK, chance), of: 'wood' }, { sides: 32 })
      kit.rod(0.1, 0.58, { at: [0, 0.29, 0], color: '#4c301b', of: 'wood' })
    } else tabletop(kit, { long: long * 0.92, wide: top, chance }, 0.6)
    const seats = round ? [0, 1, 2, 3].map((index) => ({ x: Math.cos(index * 1.57 + 0.5) * long * 0.45, z: Math.sin(index * 1.57 + 0.5) * long * 0.45 }))
      : along(long * 0.86, 0.85).flatMap(({ at }) => [{ x: at, z: wide * 0.42 }, { x: at, z: -wide * 0.42 }])
    for (const { x, z } of seats) {
      kit.within(x + chance(-0.06, 0.06), z + chance(-0.04, 0.04), chance(0, 90), () => {
        kit.rod(0.17, 0.05, { at: [0, 0.38, 0], color: pick(OAK, chance), of: 'wood' }, { sides: 18 })
        times(3, (leg) => kit.rod(0.022, 0.38, { at: [Math.cos(leg * 2.1) * 0.12, 0.19, Math.sin(leg * 2.1) * 0.12], color: '#4c301b', of: 'wood' }, { sides: 6 }))
      })
      const reach = round ? 0.5 : 0.52
      if (chance() > 0.3) (chance() > 0.5 ? mug : plate)(kit, x * (round ? reach : 0.97), 0.635, z * reach, chance)
    }
    if (chance() > 0.35) candle(kit, chance(-0.1, 0.1), 0.635, 0, 0.13)
  },
  COUNTER: (kit, { long, wide, chance }) => {
    kit.box(long * 0.98, 0.8, wide * 0.56, { at: [0, 0.4, 0], color: '#4c301b', of: 'wood' })
    for (const { at, size } of along(wide * 0.72, 0.24)) kit.box(long, 0.07, size * 0.97, { at: [0, 0.84, at], color: pick(DARK_OAK, chance), of: 'wood' }, 0.015)
    for (const { at } of along(long, 0.5)) {
      const what = chance()
      if (what > 0.72) mug(kit, at, 0.875, chance(-0.2, 0.2), chance)
      else if (what > 0.52) kit.rod(0.05, 0.26, { at: [at, 1, chance(-0.2, 0.1)], color: pick(['#2f5a3a', '#6b4a1f', '#7d8f8a'], chance), of: 'glass' }, { top: 0.02 })
      else if (what > 0.4) plate(kit, at, 0.875, chance(-0.12, 0.12), chance)
    }
  },
  SHELF: shelf,
  SOFA: (kit, { long, wide, chance }) => {
    const color = pick(['#5b3a34', '#38505c', '#54603f', '#6a5a48'], chance)
    const deep = wide * 0.86
    kit.box(long * 0.96, 0.24, deep, { at: [0, 0.18, 0], color, of: 'cloth' }, 0.06)
    kit.box(long * 0.96, 0.62, 0.22, { at: [0, 0.36, -deep / 2 + 0.11], color, of: 'cloth' }, 0.09)
    for (const side of [-1, 1]) kit.box(0.2, 0.48, deep, { at: [side * (long * 0.48 - 0.1), 0.28, 0], color, of: 'cloth' }, 0.09)
    for (const { at, size } of along(long * 0.96 - 0.44, 0.85)) kit.box(size * 0.96, 0.17, deep - 0.28, { at: [at, 0.36, 0.1], color, of: 'cloth' }, 0.07)
    kit.box(0.32, 0.13, 0.3, { at: [long * 0.3, 0.5, 0.02], turn: [0.5, 0.4, 0], color: '#b58a3c', of: 'cloth' }, 0.06)
  },
  BED: (kit, { long, wide, chance }) => {
    const cloth = pick(CLOTHS, chance)
    kit.box(long * 0.96, 0.2, wide * 0.9, { at: [0, 0.2, 0], color: '#4c301b', of: 'wood' })
    kit.box(long * 0.9, 0.16, wide * 0.82, { at: [0, 0.36, 0], color: '#cfc6b0', of: 'cloth' }, 0.06)
    kit.box(0.08, 0.72, wide * 0.94, { at: [-long * 0.47, 0.36, 0], color: '#59391f', of: 'wood' })
    kit.box(long * 0.6, 0.12, wide * 0.88, { at: [long * 0.14, 0.42, 0], color: cloth, of: 'cloth' }, 0.055)
    kit.box(long * 0.13, 0.06, wide * 0.89, { at: [-long * 0.12, 0.47, 0], color: '#ddd5c2', of: 'cloth' }, 0.03)
    for (const { at, size } of along(wide * 0.76, 0.62)) kit.box(0.32, 0.14, size * 0.88, { at: [-long * 0.34, 0.49, at], turn: [0, chance(-0.1, 0.1), 0], color: '#e2dccd', of: 'cloth' }, 0.065)
  },
  SERVER: (kit, { long, wide, chance }) => {
    for (const { at, size } of along(long, 0.8)) {
      kit.box(size * 0.95, 1.15, wide * 0.84, { at: [at, 0.575, 0], color: '#23292d', of: 'metal' })
      for (const { at: slot } of along(wide * 0.62, 0.14)) kit.box(size * 0.62, 0.02, 0.04, { at: [at, 1.155, slot], color: '#090c0e' }, 0)
      times(5, () => kit.box(0.035, 0.02, 0.035, { at: [at + size * chance(-0.38, 0.38), 1.16, wide * (chance() > 0.5 ? 0.37 : -0.37)], color: chance() > 0.3 ? '#4dffb0' : '#ffb03a', glow: 3 }, 0))
    }
  },
  MACHINE: (kit, { long, wide, chance }) => {
    const color = pick(PAINTS, chance)
    kit.box(long * 0.96, 0.5, wide * 0.9, { at: [0, 0.25, 0], color: '#4a5257', of: 'metal' })
    kit.box(long * 0.5, 0.85, wide * 0.7, { at: [-long * 0.17, 0.42, 0], color }, 0.05)
    kit.rod(wide * 0.24, long * 0.34, { at: [long * 0.26, 0.64, 0], turn: [0, 0, Math.PI / 2], color: STEEL, of: 'metal' }, { sides: 24 })
    for (const x of [0.12, 0.26, 0.4]) kit.ring(wide * 0.25, 0.03, { at: [long * x, 0.64, 0], turn: [0, Math.PI / 2, 0], color: IRON, of: 'metal' })
    kit.rod(0.05, wide * 0.8, { at: [-long * 0.4, 0.93, 0], turn: [Math.PI / 2, 0, 0], color: BRASS, of: 'metal' })
    kit.rod(0.16, 0.08, { at: [-long * 0.17, 0.88, 0], color: IRON, of: 'metal' }, { sides: 20 })
    kit.box(0.08, 0.04, 0.08, { at: [-long * 0.02, 0.87, wide * 0.24], color: '#ff4b2e', glow: 3 })
  },
  TANK: (kit, { long, wide }) => {
    const radius = wide * 0.44
    if (long < wide * 1.35) {
      kit.rod(radius, 1, { at: [0, 0.5, 0], color: '#8d9a9b', of: 'metal' }, { sides: 34 })
      kit.rod(radius, 0.16, { at: [0, 1.08, 0], color: '#9aa6a7', of: 'metal' }, { top: radius * 0.62, sides: 34 })
      kit.ring(radius, 0.03, { at: [0, 1, 0], turn: [Math.PI / 2, 0, 0], color: IRON, of: 'metal' })
      kit.rod(0.16, 0.1, { at: [0, 1.2, 0], color: '#5b6a72', of: 'metal' }, { sides: 20 })
    } else {
      kit.rod(radius, long * 0.92, { at: [0, radius + 0.1, 0], turn: [0, 0, Math.PI / 2], color: '#8d9a9b', of: 'metal' }, { sides: 30 })
      for (const { at } of along(long * 0.9, 1)) kit.ring(radius, 0.03, { at: [at, radius + 0.1, 0], turn: [0, Math.PI / 2, 0], color: IRON, of: 'metal' })
    }
    kit.rod(0.06, wide * 0.5, { at: [radius * 0.5, 1.15, wide * 0.24], turn: [Math.PI / 2, 0, 0], color: '#b0452e' })
  },
  TREE: (kit, space) => over(space, Math.min(space.wide, 3), (x, z, w, d) => {
    const { chance } = space
    const radius = Math.min(w, d) * 0.52
    kit.rod(0.17, 1.1, { at: [x, 0.55, z], color: '#5c4630', of: 'bark' }, { top: 0.11, sides: 9 })
    kit.lump([radius * 0.8, radius * 0.5, radius * 0.8], { at: [x, 1.05, z], color: '#1f3213', of: 'leaf' }, { chance, detail: 2 })
    leaves(kit, { x, z, y: 1, radius, colors: GREENS, chance })
    times(4, (index) => leaves(kit, { x: x + Math.cos(index * 1.7 + 1) * radius * 0.5, z: z + Math.sin(index * 1.7 + 1) * radius * 0.5, y: 1.2, radius: radius * 0.45, colors: GREENS, chance }))
  }),
  PINE: (kit, space) => over(space, Math.min(space.wide, 2.4), (x, z, w, d) => {
    const { chance } = space
    const radius = Math.min(w, d) * 0.52
    kit.rod(0.12, 0.6, { at: [x, 0.3, z], color: '#4a3724', of: 'bark' }, { sides: 8 })
    times(8, (tier) => {
      const reach = radius * (1 - tier / 8.6)
      const branches = Math.round(8 + reach * 9)
      const turned = chance(0, 6)
      times(branches, (index) => {
        const angle = turned + (index / branches) * Math.PI * 2 + chance(-0.12, 0.12)
        const long = reach * chance(0.82, 1.06)
        kit.lump([long * 0.52, 0.035, 0.085 + long * 0.08], { at: [x + Math.cos(angle) * long * 0.52, 0.34 + tier * 0.2, z + Math.sin(angle) * long * 0.52], turn: [0, -angle, -0.34], color: pick(NEEDLES, chance), of: 'leaf' }, { chance, detail: 1, rough: 0.3 })
      })
    })
  }),
  BUSH: (kit, space) => over(space, 0.85, (x, z, w, d) => leaves(kit, { x, z, y: 0.12, radius: Math.min(w, d) * 0.56, colors: GREENS, chance: space.chance })),
  PILLAR: (kit, space) => over(space, 1, (x, z, w, d) => {
    const side = Math.min(w, d)
    kit.box(side * 0.9, 0.16, side * 0.9, { at: [x, 0.08, z], color: STONE[1], of: 'stone' }, 0.03)
    kit.rod(side * 0.34, 1.35, { at: [x, 0.7, z], color: STONE[0], of: 'stone' }, { sides: 24 })
    kit.rod(side * 0.36, 0.12, { at: [x, 1.36, z], color: STONE[2], of: 'stone' }, { top: side * 0.42, sides: 24 })
    kit.box(side * 0.82, 0.12, side * 0.82, { at: [x, 1.46, z], color: STONE[2], of: 'stone' }, 0.03)
  }),
  BOULDER: (kit, { long, wide, chance }) => {
    kit.lump([long * 0.4, Math.min(long, wide) * 0.36, wide * 0.4], { at: [0, wide * 0.1, 0], turn: [0, chance(0, 6), 0], color: pick(STONE, chance), of: 'rock' }, { chance, detail: 2, rough: 0.13 })
    times(7, (index) => {
      const size = chance(0.06, 0.18)
      kit.lump([size, size * 0.7, size], { at: [Math.cos(index * 0.9) * long * 0.42, size * 0.4, Math.sin(index * 0.9) * wide * 0.42], color: pick(STONE, chance), of: 'rock' }, { chance })
    })
  },
  STALAGMITE: (kit, space) => over(space, 1, (x, z, w, d) => {
    const { chance } = space
    const side = Math.min(w, d)
    times(4, (index) => {
      const main = index === 0
      const radius = side * (main ? 0.3 : chance(0.1, 0.17))
      const [dx, dz] = main ? [0, 0] : [Math.cos(index * 2.2) * side * 0.3, Math.sin(index * 2.2) * side * 0.3]
      const high = radius * 4.2
      times(5, (part) => kit.rod(radius * (1 - part * 0.19), high / 5, { at: [x + dx + chance(-0.02, 0.02), (high / 5) * (part + 0.5), z + dz + chance(-0.02, 0.02)], turn: [0, chance(0, 3), 0], color: pick(STONE, chance), of: 'rock' }, { top: radius * (1 - (part + 1) * 0.19), sides: 11 }))
    })
  }),
  LOG: (kit, { long, wide, chance }) => {
    const radius = Math.min(wide * 0.36, 0.34)
    kit.rod(radius, long * 0.94, { at: [0, radius * 0.9, 0], turn: [0, 0, Math.PI / 2], color: '#5c4630', of: 'bark' }, { top: radius * 0.85, sides: 16 })
    for (const side of [-1, 1]) kit.rod(radius * 0.86, 0.03, { at: [side * long * 0.475, radius * 0.9, 0], turn: [0, 0, Math.PI / 2], color: '#b08a5a', of: 'wood' }, { sides: 16 })
    times(3, () => kit.rod(0.05, 0.4, { at: [chance(-0.35, 0.35) * long, radius * 1.3, radius * chance(-0.8, 0.8)], turn: [chance(-1.2, 1.2), 0, 0.5], color: '#4a3724', of: 'bark' }, { top: 0.03, sides: 7 }))
    times(8, () => kit.lump([0.13, 0.03, 0.08], { at: [chance(-0.4, 0.4) * long, radius * 1.86, chance(-0.12, 0.12)], color: '#55702a', of: 'leaf' }, { chance }))
  },
  STUMP: (kit, space) => over(space, 1, (x, z, w, d) => {
    const { chance } = space
    const radius = Math.min(w, d) * 0.33
    kit.rod(radius * 1.15, 0.42, { at: [x, 0.21, z], color: '#5c4630', of: 'bark' }, { top: radius, sides: 14 })
    kit.rod(radius * 0.9, 0.03, { at: [x, 0.43, z], color: '#b98f5c', of: 'wood' }, { sides: 18 })
    for (const size of [0.3, 0.52, 0.74]) kit.ring(radius * size, 0.006, { at: [x, 0.446, z], turn: [Math.PI / 2, 0, 0], color: '#7a5a34', of: 'wood' })
    times(5, (index) => kit.within(x, z, index * 72 + chance(-15, 15), () => kit.rod(0.09, radius * 0.9, { at: [radius * 1.2, 0.05, 0], turn: [0, 0, Math.PI / 2 - 0.2], color: '#4f3c28', of: 'bark' }, { top: 0.03, sides: 7 })))
  }),
  TENT: (kit, { long, wide, chance }) => {
    const [cloth, high] = [pick(['#b7a27a', '#8f8362', '#a5583f', '#6f7f83'], chance), 1.25]
    const lean = Math.atan2(high, wide / 2)
    const slope = Math.hypot(wide / 2, high)
    for (const side of [-1, 1]) {
      kit.box(long * 0.9, 0.035, slope, { at: [0, high / 2, (side * wide) / 4], turn: [side * lean, 0, 0], color: cloth, of: 'cloth' })
      for (const { at } of along(long * 0.9, 0.9)) {
        kit.box(0.04, 0.05, slope, { at: [at, high / 2 + 0.02, (side * wide) / 4], turn: [side * lean, 0, 0], color: '#6d5a3c', of: 'cloth' })
        kit.rod(0.02, 0.2, { at: [at, 0.08, side * wide * 0.52], turn: [side * 0.5, 0, 0], color: '#59391f', of: 'wood' }, { sides: 6 })
      }
    }
    kit.rod(0.045, long, { at: [0, high + 0.02, 0], turn: [0, 0, Math.PI / 2], color: '#6d4a2b', of: 'wood' })
  },
  WELL: (kit, { long, wide, chance }) => {
    const radius = Math.min(long, wide) * 0.4
    for (const level of [0, 1, 2]) times(12, (index) => kit.within(0, 0, index * 30 + level * 15 + chance(-2, 2), () => kit.box(0.24, 0.2, radius * 0.5, { at: [radius, 0.1 + level * 0.19, 0], color: pick(STONE, chance), of: 'stone' }, 0.04)))
    kit.rod(radius * 0.9, 0.06, { at: [0, 0.12, 0], color: '#12303a', of: 'water' }, { sides: 24 })
    for (const side of [-1, 1]) kit.box(0.1, 1.2, 0.1, { at: [side * radius, 0.6, 0], color: '#59391f', of: 'wood' })
    kit.rod(0.06, radius * 2.1, { at: [0, 1.1, 0], turn: [0, 0, Math.PI / 2], color: '#7a5330', of: 'wood' })
    kit.rod(0.1, 0.3, { at: [0, 1.1, 0], turn: [0, 0, Math.PI / 2], color: '#a88a5a', of: 'straw' })
    kit.rod(0.11, 0.2, { at: [radius * 0.55, 0.72, radius * 0.75], color: '#6d4a2b', of: 'wood' }, { top: 0.13 })
  },
  HAY: (kit, space) => over(space, 0.95, (x, z, w, d) => kit.within(x, z, space.chance(-6, 6), () => {
    kit.box(w * 0.92, 0.52, d * 0.8, { at: [0, 0.26, 0], color: '#c9a24a', of: 'straw' }, 0.07)
    for (const side of [-0.25, 0.25]) kit.box(0.025, 0.54, d * 0.82, { at: [side * w, 0.265, 0], color: '#6d4a2b', of: 'cloth' })
    times(9, () => kit.box(0.24, 0.012, 0.014, { at: [space.chance(-0.6, 0.6) * w, 0.03, space.chance(-0.58, 0.58) * d], turn: [0, space.chance(0, 3), 0], color: '#d2ae5a', of: 'paper' }, 0))
  })),
  SACKS: (kit, space) => over(space, 0.6, (x, z, w, d) => {
    const { chance } = space
    const color = pick(['#a58e63', '#8f7a54', '#b59d72'], chance)
    const high = chance(0.2, 0.3)
    kit.lump([w * 0.5, high, d * 0.44], { at: [x, high * 0.8, z], turn: [0, chance(0, 3), 0], color, of: 'cloth' }, { chance, detail: 2, rough: 0.07 })
    kit.rod(0.05, 0.12, { at: [x, high * 1.85, z], color, of: 'cloth' }, { top: 0.09 })
  }),
  CHEST: (kit, space) => over(space, 1, (x, z, w, d) => kit.within(x, z, 0, () => {
    const [long, deep] = [w * 0.82, d * 0.58]
    kit.box(long, 0.36, deep, { at: [0, 0.18, 0], color: '#6d4320', of: 'wood' })
    kit.rod(deep / 2, long, { at: [0, 0.36, 0], turn: [0, 0, Math.PI / 2], color: '#7d4f27', of: 'wood' }, { sides: 24 })
    for (const at of [-0.42, 0, 0.42]) kit.rod(deep / 2 + 0.02, 0.07, { at: [at * long, 0.36, 0], turn: [0, 0, Math.PI / 2], color: BRASS, of: 'metal' }, { sides: 24 })
    kit.box(0.14, 0.17, 0.06, { at: [0, 0.34, deep / 2 + 0.02], color: BRASS, of: 'metal' })
  })),
  BENCH: (kit, { long, wide, chance }) => {
    for (const z of [-0.09, 0.09]) kit.box(long * 0.94, 0.06, 0.17, { at: [0, 0.4, z * Math.min(1.4, wide)], color: pick(OAK, chance), of: 'wood' })
    for (const side of [-1, 1]) kit.box(0.1, 0.38, 0.34, { at: [side * long * 0.38, 0.19, 0], color: '#4c301b', of: 'wood' })
  },
  BOOKCASE: (kit, { long, wide, chance }) => {
    const deep = wide * 0.62
    kit.box(long * 0.98, 1.2, deep, { at: [0, 0.6, 0], color: '#4c301b', of: 'wood' })
    kit.box(long, 0.06, deep + 0.06, { at: [0, 1.22, 0], color: '#65401f', of: 'wood' })
    let x = -long / 2 + 0.12
    while (x < long / 2 - 0.12) {
      const thick = chance(0.05, 0.11)
      if (chance() > 0.12) kit.box(thick * 0.9, chance(0.14, 0.24), deep * chance(0.6, 0.8), { at: [x, 1.34, chance(-0.02, 0.04)], turn: [0, 0, chance(-0.08, 0.08)], color: pick(CLOTHS, chance), of: 'cloth' }, 0.012)
      x += thick
    }
  },
  STATUE: (kit, { long, wide, chance }) => {
    const side = Math.min(long, wide)
    kit.box(side * 0.86, 0.3, side * 0.86, { at: [0, 0.15, 0], color: STONE[1], of: 'stone' }, 0.04)
    kit.box(side * 0.66, 0.14, side * 0.66, { at: [0, 0.36, 0], color: STONE[0], of: 'stone' }, 0.03)
    kit.rod(side * 0.24, 0.62, { at: [0, 0.72, 0], color: STONE[2], of: 'stone' }, { top: side * 0.17, sides: 14 })
    kit.lump([side * 0.17, 0.17, side * 0.29], { at: [0, 1.05, 0], color: STONE[2], of: 'stone' }, { chance, detail: 2, rough: 0.04 })
    kit.lump([side * 0.11, 0.14, side * 0.11], { at: [0.02, 1.3, 0], color: STONE[2], of: 'stone' }, { chance, detail: 2, rough: 0.03 })
    kit.box(0.05, 0.05, side * 0.95, { at: [side * 0.24, 0.95, 0], turn: [0, 0.35, 0], color: STONE[0], of: 'stone' })
  },
  ALTAR: (kit, { long, wide, chance }) => {
    kit.box(long * 0.96, 0.14, wide * 0.94, { at: [0, 0.07, 0], color: STONE[1], of: 'stone' }, 0.03)
    kit.box(long * 0.78, 0.6, wide * 0.6, { at: [0, 0.42, 0], color: STONE[0], of: 'stone' }, 0.03)
    kit.box(long * 0.86, 0.12, wide * 0.72, { at: [0, 0.76, 0], color: STONE[2], of: 'stone' }, 0.03)
    kit.box(long * 0.34, 0.02, wide * 0.78, { at: [0, 0.83, 0], color: '#6d1f24', of: 'cloth' })
    kit.rod(0.07, 0.17, { at: [0, 0.92, 0], color: BRASS, of: 'metal' }, { top: 0.12, sides: 18 })
    for (const side of [-1, 1]) for (const step of [0.28, 0.35]) candle(kit, side * long * step, 0.82, chance(-0.12, 0.12) * wide, chance(0.09, 0.2))
  },
  COFFIN: (kit, { long, wide }) => {
    const deep = Math.min(wide * 0.8, long * 0.5)
    kit.box(long * 0.94, 0.5, deep, { at: [0, 0.25, 0], color: STONE[1], of: 'stone' }, 0.03)
    kit.box(long * 0.98, 0.14, deep * 1.08, { at: [0, 0.57, 0], color: STONE[2], of: 'stone' }, 0.04)
    kit.box(long * 0.78, 0.08, deep * 0.62, { at: [0, 0.66, 0], color: STONE[0], of: 'stone' }, 0.035)
    kit.box(long * 0.46, 0.06, 0.07, { at: [0.02, 0.72, 0], color: STONE[2], of: 'stone' })
    kit.box(0.07, 0.06, deep * 0.4, { at: [-long * 0.12, 0.72, 0], color: STONE[2], of: 'stone' })
  },
  THRONE: (kit, { long, wide }) => {
    const side = Math.min(long, wide)
    kit.box(side * 0.96, 0.12, side * 0.96, { at: [0, 0.06, 0], color: STONE[1], of: 'stone' }, 0.03)
    kit.box(side * 0.6, 0.36, side * 0.6, { at: [0, 0.28, 0.04], color: '#4c301b', of: 'wood' })
    kit.box(side * 0.48, 0.1, side * 0.48, { at: [0, 0.5, 0.06], color: '#7d1f26', of: 'cloth' }, 0.045)
    kit.box(side * 0.68, 1.15, 0.13, { at: [0, 0.68, -side * 0.31], color: '#59391f', of: 'wood' })
    for (const at of [-1, 1]) {
      kit.box(0.11, 0.14, side * 0.62, { at: [at * side * 0.32, 0.66, 0.02], color: BRASS, of: 'metal' }, 0.04)
      kit.cone(0.07, 0.24, { at: [at * side * 0.31, 1.36, -side * 0.31], color: BRASS, of: 'metal' })
    }
  },
  ANVIL: (kit, { long, wide }) => {
    const side = Math.min(long, wide)
    kit.rod(side * 0.34, 0.4, { at: [0, 0.2, 0], color: '#5c4630', of: 'bark' }, { sides: 16 })
    kit.box(side * 0.3, 0.18, side * 0.2, { at: [0, 0.48, 0], color: IRON, of: 'metal' })
    kit.box(side * 0.5, 0.13, side * 0.26, { at: [-side * 0.04, 0.62, 0], color: '#63676b', of: 'metal' })
    kit.cone(side * 0.12, side * 0.32, { at: [side * 0.36, 0.63, 0], turn: [0, 0, -Math.PI / 2], color: '#63676b', of: 'metal' })
    kit.box(0.07, 0.07, 0.17, { at: [-side * 0.1, 0.72, 0.03], turn: [0, 0.6, 0], color: IRON, of: 'metal' })
    kit.rod(0.02, 0.34, { at: [-side * 0.02, 0.72, 0.18], turn: [Math.PI / 2, 0, -0.6], color: '#7a5330', of: 'wood' }, { sides: 7 })
  },
  CAR: (kit, space) => car(kit, space),
  VAN: (kit, space) => car(kit, space, true),
  TRUCK: (kit, { long, wide, chance }) => {
    const color = pick(CARS, chance)
    const body = Math.min(wide * 0.9, long * 0.4)
    const cab = Math.min(2, long * 0.27)
    kit.box(long * 0.96, 0.14, body * 0.7, { at: [0, 0.42, 0], color: '#22272b', of: 'metal' })
    const box = long - cab - 0.3
    kit.box(box, 1.15, body, { at: [-long / 2 + box / 2 + 0.06, 1.05, 0], color: '#c9cec9' }, 0.05)
    for (const { at } of along(box, 0.6)) kit.box(0.04, 0.03, body * 0.96, { at: [-long / 2 + box / 2 + 0.06 + at, 1.63, 0], color: '#a3aaa8', of: 'metal' })
    kit.box(cab * 0.72, 0.95, body * 0.94, { at: [long / 2 - cab * 0.64, 0.92, 0], color }, 0.1)
    kit.box(0.3, 0.4, body * 0.84, { at: [long / 2 - cab * 0.3, 1.1, 0], turn: [0, 0, 0.35], color: '#10171c', of: 'glass' }, 0.05)
    kit.box(cab * 0.36, 0.5, body * 0.88, { at: [long / 2 - cab * 0.2, 0.6, 0], color }, 0.08)
    for (const side of [-1, 1]) for (const x of [-0.4, -0.29, 0.36]) wheel(kit, x * long, side * (body / 2 - 0.04), 0.32)
    headlights(kit, long - 0.06, body, 0.6)
  },
  AIRCRAFT: (kit, { long, wide }) => {
    const color = '#8c979c'
    kit.lump([long * 0.47, 0.55, wide * 0.13], { at: [0, 0.8, 0], color }, { chance: () => 0, detail: 3 })
    kit.lump([long * 0.12, 0.3, wide * 0.08], { at: [long * 0.29, 1.12, 0], color: '#10202a', of: 'glass' }, { chance: () => 0, detail: 3 })
    for (const side of [-1, 1]) {
      kit.box(long * 0.24, 0.1, wide * 0.42, { at: [-long * 0.04, 0.85, side * wide * 0.28], turn: [0, side * 0.32, 0], color }, 0.045)
      kit.box(long * 0.12, 0.08, wide * 0.2, { at: [-long * 0.4, 1, side * wide * 0.14], turn: [0, side * 0.4, 0], color }, 0.035)
      kit.rod(wide * 0.055, long * 0.24, { at: [-long * 0.03, 0.72, side * wide * 0.24], turn: [0, 0, Math.PI / 2], color: '#59646a', of: 'metal' }, { sides: 20 })
      kit.box(0.08, 0.06, 0.08, { at: [-long * 0.1, 0.92, side * wide * 0.47], color: side > 0 ? '#4dff88' : '#ff3b2a', glow: 4 })
    }
    kit.box(long * 0.13, 0.6, 0.07, { at: [-long * 0.4, 1.35, 0], turn: [0, 0, 0.3], color: '#a5462f' })
  },
  CART: (kit, { long, wide, chance }) => {
    const [bed, body] = [long * 0.68, wide * 0.72]
    const middle = -long * 0.12
    for (const { at, size } of along(body, 0.2)) kit.box(bed, 0.05, size * 0.94, { at: [middle, 0.5, at], color: pick(OAK, chance), of: 'wood' }, 0.01)
    for (const side of [-1, 1]) {
      kit.box(bed, 0.26, 0.05, { at: [middle, 0.66, (side * body) / 2], color: '#6d4a2b', of: 'wood' })
      kit.box(long * 0.42, 0.06, 0.06, { at: [long * 0.29, 0.46, side * body * 0.3], color: '#59391f', of: 'wood' })
      spokes(kit, middle, side * (body / 2 + 0.12), 0.42)
    }
    kit.box(0.05, 0.26, body, { at: [middle - bed / 2, 0.66, 0], color: '#6d4a2b', of: 'wood' })
    times(5, () => kit.lump([0.24, 0.2, 0.22], { at: [middle + chance(-0.35, 0.35) * bed, 0.68, chance(-0.28, 0.28) * body], color: pick(['#a58e63', '#8f7a54', '#6b6a3a'], chance), of: 'cloth' }, { chance, detail: 2, rough: 0.08 }))
  },
  BOAT: (kit, { long, wide, chance }) => {
    const half = wide * 0.42
    const outline = new Outline()
    outline.moveTo(-long * 0.47, -half * 0.6)
    outline.quadraticCurveTo(0, -half * 1.35, long * 0.49, 0)
    outline.quadraticCurveTo(0, half * 1.35, -long * 0.47, half * 0.6)
    outline.closePath()
    const hull = (scale: number, high: number, y: number, color: string) => {
      const shape = new ExtrudeGeometry(outline, { depth: high, bevelEnabled: false, curveSegments: 18 })
      shape.scale(scale, scale, 1)
      kit.add(shape, { at: [0, y + high, 0], turn: [Math.PI / 2, 0, 0], color, of: 'wood' })
    }
    hull(1, 0.36, 0.02, '#59391f')
    hull(0.9, 0.02, 0.38, '#2c1c10')
    for (const x of [-0.26, 0.02, 0.24]) kit.box(0.24, 0.05, half * (x > 0.2 ? 1.35 : 1.95), { at: [x * long, 0.43, 0], color: pick(OAK, chance), of: 'wood' })
    for (const side of [-1, 1]) kit.within(0, side * half * 0.5, side * 9, () => {
      kit.rod(0.025, long * 0.55, { at: [0, 0.5, 0], turn: [0, 0, Math.PI / 2], color: '#a98556', of: 'wood' }, { sides: 7 })
      kit.box(0.42, 0.025, 0.14, { at: [-long * 0.27, 0.5, 0], color: '#a98556', of: 'wood' })
    })
  },
}

/** What is left of a thing, made of what it was made of. */
export const wreck = (kit: Kit, { long, wide, chance }: Space, part: Pick<Part, 'color' | 'of'>) =>
  times(Math.round(16 * long * wide), () => kit.box(chance(0.08, 0.42), chance(0.03, 0.09), chance(0.05, 0.13), {
    at: [chance(-0.5, 0.5) * long, chance(0.03, 0.14), chance(-0.5, 0.5) * wide], turn: [chance(-0.35, 0.35), chance(0, 6.3), chance(-0.35, 0.35)], ...part,
  }, 0.01))
