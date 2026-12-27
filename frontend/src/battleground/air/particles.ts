import type { BattleMap, Piece, Thing } from '@/api/contract'
import { explodes, isFlame } from '../changes'
import { chance, Region, type Spot } from '../geometry'
import { isLit, tintOf } from '../glow'
import { type Air, wallsOf } from './weather'

/** What the layer above a map can draw. The numbers are read by its shader. */
export const KIND = { rain: 0, splash: 1, snow: 2, ember: 3, smoke: 4, mote: 5, firefly: 6, spark: 7, sand: 8, steam: 9, flame: 10, glow: 11, caustic: 12 } as const

export type Kind = keyof typeof KIND
export type Tint = readonly [red: number, green: number, blue: number]

/** Something small that lives above one place for ever, always repeating itself a little differently. */
export interface Speck { kind: Kind; x: number; y: number; size: number; seed: number; tint: Tint }

const MOST: Partial<Record<Kind, number>> = { rain: 900, splash: 420, snow: 760, mote: 160, firefly: 36, sand: 220, ember: 260, smoke: 90, spark: 60, steam: 24, flame: 220, glow: 60, caustic: 24 }
const PALE: Tint = [0.78, 0.86, 1]
const DUST: Tint = [1, 0.9, 0.72]
const POLLEN: Tint = [1, 0.96, 0.66]
const GLOW_WORM: Tint = [0.78, 1, 0.36]
const HOT: Tint = [1, 0.78, 0.36]
const SOOT: Tint = [0.05, 0.045, 0.045]
const ASH: Tint = [0.3, 0.29, 0.29]
const GRIT: Tint = [0.93, 0.78, 0.55]
const VAPOUR: Tint = [0.72, 0.78, 0.84]

const whole = ({ width, height }: BattleMap) => Region.of([{ x: 0, y: 0, w: width, h: height }])

/** Rooms the players have not seen stay without any sign of life on their screen. */
const unseen = ({ rooms }: BattleMap, players: boolean) => Region.of(players ? rooms.filter(({ unexplored }) => unexplored) : [])

/** Where rain and snow come down. */
export const underTheSky = (map: BattleMap, { roofed }: Air, players: boolean) => whole(map).without(roofed).without(unseen(map, players))

/** Where rain and snow are seen against something. In front of a chasm they would look like stars. */
export const whereItFalls = (map: BattleMap, air: Air, players: boolean) => underTheSky(map, air, players).without(Region.of(map.pieces.filter(({ thing, state }) => thing === 'CHASM' && state !== 'ABSENT')))

/** Where mist and dust can hang: outside if there is an outside, otherwise between the walls. */
export const inTheAir = (map: BattleMap, air: Air, players: boolean) => {
  const sky = underTheSky(map, air, players)
  return sky.isEmpty ? whole(map).without(wallsOf(map.pieces)).without(unseen(map, players)) : sky
}

/** Spreads so many specks for each square evenly, and never more than the layer can carry. */
const scatter = (region: Region, kind: Kind, each: number, tint: Tint, size: [least: number, most: number]): Speck[] => {
  const spots = region.all
  const many = Math.min(MOST[kind] ?? 100, Math.round(spots.length * each))
  return Array.from({ length: many }, (_, index) => {
    const at = spots[Math.floor(((index + 0.5) / many) * spots.length)] as Spot
    const [across, down, seed] = [chance(index, 3, at.x), chance(index, 7, at.y), chance(index, 11, at.x + at.y)]
    return { kind, x: at.x + across, y: at.y + down, size: size[0] + (size[1] - size[0]) * chance(index, 13), seed, tint }
  })
}

/** The far edge of a thing, where its smoke leaves it. */
const rimOf = (piece: Piece): Piece => ({ ...piece, y: piece.y - piece.h * 0.1 - 0.5, h: 0.5 })

const above = ({ x, y, w, h }: Piece, kind: Kind, many: number, tint: Tint, size: [least: number, most: number], wide = 0.7): Speck[] => Array.from({ length: many }, (_, index) => ({
  kind, tint, seed: chance(x + index, y, 21), size: size[0] + (size[1] - size[0]) * chance(index, x, 23),
  x: x + w * (0.5 + (chance(x, y + index, 25) - 0.5) * wide), y: y + h * (0.5 + (chance(x + index, y + index, 27) - 0.5) * wide),
}))

const isOutdoors = (piece: Piece, sky: Region) => sky.has(Math.floor(piece.x + piece.w / 2), Math.floor(piece.y + piece.h / 2))

/** Where the flame of a light stands above its square, and how large it is. */
const HIGH_FLAMES: Partial<Record<Thing, { up: number; size: number }>> = { TORCH: { up: 0.3, size: 0.62 }, BRAZIER: { up: 0.16, size: 0.95 }, FIRE: { up: 0.02, size: 1.05 } }

/** Tongues of every size that lean on each other: the tall ones in the middle, small ones licking at the edges. */
const flamesOn = (piece: Piece): Speck[] => {
  const [cx, cy] = [piece.x + piece.w / 2, piece.y + piece.h / 2]
  const at = piece.kind === 'LIGHT' ? piece.thing && HIGH_FLAMES[piece.thing] : null
  if (piece.kind === 'LIGHT' && !at) return []
  const many = at ? 5 : Math.min(26, 7 + piece.w * piece.h * 2.6)
  const flames = Array.from({ length: many }, (_, index): Speck => {
    const [turn, out, dice] = [index * 2.39996, Math.sqrt((index + 0.4) / many), chance(piece.x + index, piece.y, 5)]
    const wide = at ? { x: 0.11 * at.size, y: 0.07 * at.size } : { x: piece.w * 0.43, y: piece.h * 0.4 }
    const size = (at?.size ?? Math.min(1.9, 0.95 + Math.min(piece.w, piece.h) * 0.36)) * (1.15 - out * 0.7) * (0.7 + dice * 0.6)
    return { kind: 'flame', x: cx + Math.cos(turn) * out * wide.x, y: cy - (at?.up ?? 0.1) + Math.sin(turn) * out * wide.y, size, seed: chance(index, piece.x + piece.y, 6), tint: HOT }
  }).sort((one, other) => one.y - other.y)
  const [wide, high] = at ? [at.size, at.size] : [piece.w, piece.h]
  const beds = at ? 1 : Math.max(1, Math.round(Math.max(piece.w, piece.h) / Math.min(piece.w, piece.h)))
  const glow = Array.from({ length: beds }, (_, index): Speck => {
    const along = (index + 0.5) / beds - 0.5
    return { kind: 'glow', x: cx + (wide >= high ? along * wide : 0) * (at ? 0 : 1), y: cy - (at?.up ?? 0.1) + (wide < high ? along * high : 0) * (at ? 0 : 1), size: Math.min(wide, high) * 1.9, seed: chance(piece.x, index, 8), tint: [1, 0.42, 0.1] }
  })
  return [...glow, ...flames]
}

const fromPiece = (piece: Piece, sky: Region): Speck[] => {
  const area = piece.w * piece.h
  if (piece.state === 'BURNING') {
    return [...flamesOn(piece), ...above(rimOf(piece), 'smoke', Math.min(12, 5 + area), explodes(piece) ? SOOT : [0.09, 0.08, 0.078], [1.5, 2.8]), ...above(piece, 'ember', Math.min(44, 14 + area * 5), HOT, [0.13, 0.32])]
  }
  if (piece.kind === 'LIGHT' && piece.state === 'BROKEN') return above(piece, 'spark', 10, [0.75, 0.9, 1], [0.07, 0.13], 0.3)
  if (piece.thing === 'LAVA') return above(piece, 'ember', Math.min(60, area * 1.6), [1, 0.5, 0.14], [0.15, 0.28], 0.94)
  if (!isLit(piece)) return []
  if (piece.thing === 'NEON') return above(piece, 'spark', 3, tintOf(piece), [0.06, 0.1], 0.8)
  if (piece.thing === 'CRYSTAL') return [{ kind: 'caustic', x: piece.x + 0.5, y: piece.y + 0.5, size: 5.4, seed: chance(piece.x, piece.y, 4), tint: tintOf(piece) }, ...above(piece, 'mote', 9, tintOf(piece), [0.1, 0.2], 2.6)]
  if (!isFlame(piece.thing) || piece.thing === 'CANDLES') return []
  const embers = [...flamesOn(piece), ...above(piece, 'ember', piece.thing === 'TORCH' ? 4 : 9, HOT, [0.12, 0.24], 0.35)]
  return piece.thing === 'FIRE' && isOutdoors(piece, sky) ? [...embers, ...above(rimOf(piece), 'smoke', 3, ASH, [0.8, 1.3], 0.2)] : embers
}

/** Everything that moves above a map, apart from the mist. Always the same for the same map. */
export const specksOf = (map: BattleMap, air: Air, players: boolean): Speck[] => {
  const [sky, space, dark] = [underTheSky(map, air, players), inTheAir(map, air, players), unseen(map, players)]
  const ground = whereItFalls(map, air, players)
  const falling = air.falling === 'rain' ? [...scatter(ground, 'rain', 3.2, PALE, [0.3, 0.55]), ...scatter(ground, 'splash', 1.3, PALE, [0.06, 0.15])]
    : air.falling === 'snow' ? scatter(ground, 'snow', 2.4, [1, 1, 1], [0.035, 0.1]) : []
  const floating = air.floating === 'fireflies' ? scatter(space, 'firefly', 0.16, GLOW_WORM, [0.3, 0.45])
    : air.floating === 'sand' ? scatter(space, 'sand', 1, GRIT, [0.5, 1.1])
      : air.floating === 'pollen' ? scatter(space, 'mote', 0.28, POLLEN, [0.08, 0.13])
        : air.floating === 'dust' ? scatter(space, 'mote', 0.5, DUST, [0.07, 0.12]) : []
  const pieces = map.pieces.filter((piece) => piece.state !== 'ABSENT' && !dark.has(Math.floor(piece.x + piece.w / 2), Math.floor(piece.y + piece.h / 2)))
  const steaming = air.falling === 'rain' ? scatter(sky, 'steam', 0.04, VAPOUR, [1.1, 1.8]) : []
  const counts = new Map<Kind, number>()
  return [...steaming, ...pieces.flatMap((piece) => fromPiece(piece, sky)), ...floating, ...falling].filter(({ kind }) => {
    const count = (counts.get(kind) ?? 0) + 1
    counts.set(kind, count)
    return count <= (MOST[kind] ?? 100)
  })
}

/** What lies between the walls and is known to whoever looks. */
export const seenFloor = (map: BattleMap, players: boolean) => whole(map).without(wallsOf(map.pieces)).without(unseen(map, players))

export interface Glow { x: number; y: number; tint: Tint; strength: number }

const LAMP: Tint = [1, 0.8, 0.55]
const FLAME: Tint = [1, 0.56, 0.25]

/** What lights up the mist and the dust. */
export const glowsOf = (map: BattleMap, players: boolean): Glow[] => {
  const dark = unseen(map, players)
  return map.pieces.filter((piece) => (isLit(piece) || (piece.thing === 'LAVA' && piece.state !== 'ABSENT')) && !dark.has(Math.floor(piece.x + piece.w / 2), Math.floor(piece.y + piece.h / 2))).map((piece) => {
    const at = { x: piece.x + piece.w / 2, y: piece.y + piece.h / 2 }
    if (piece.thing === 'NEON' || piece.thing === 'CRYSTAL') return { ...at, tint: tintOf(piece), strength: 0.8 }
    if (piece.thing === 'LAVA') return { ...at, tint: [1, 0.32, 0.1], strength: Math.max(piece.w, piece.h) / 3 }
    return { ...at, tint: piece.state === 'BURNING' || isFlame(piece.thing) ? FLAME : LAMP, strength: piece.state === 'BURNING' ? 1.4 : 1 }
  })
}
