import type { BattleMap, Ground, Piece, Thing } from '@/api/contract'
import { Region } from '../geometry'
import { isSetIn } from '../Structure'

export type Hour = 'day' | 'dusk' | 'night'
/** The mood a place is developed in. */
export type Look = 'city' | 'works' | 'meadow' | 'frost' | 'desert' | 'dungeon' | 'cave' | 'hearth'

export interface Air {
  hour: Hour
  look: Look
  falling: 'rain' | 'snow' | null
  /** What drifts about in calm air. */
  floating: 'dust' | 'pollen' | 'fireflies' | 'sand' | null
  /** From 0, clear, to 1. */
  mist: number
  /** Squares where nothing falls from the sky. */
  roofed: Region
}

const NATURE: ReadonlySet<Ground> = new Set(['GRASS', 'DIRT', 'SAND', 'SNOW', 'ASPHALT'])
const UNDER_A_ROOF: ReadonlySet<Ground> = new Set(['WOOD', 'TILE', 'METAL', 'CAVE'])
const OUTDOORS: ReadonlySet<Thing | null> = new Set<Thing>(['TREE', 'PINE', 'BUSH', 'STUMP', 'TENT', 'CART', 'FENCE', 'PALISADE'])
const MOSTLY = 0.6
/** The part of a map that has to lie under the sky before there is any weather. */
const WORTH_IT = 0.05

const everywhere = ({ width, height }: Pick<BattleMap, 'width' | 'height'>) => Region.of([{ x: 0, y: 0, w: width, h: height }])

/** Holes count as well, because a roof does not fall with a wall. */
export const wallsOf = (pieces: Piece[]) => Region.of(pieces.filter((piece) => piece.kind === 'DOOR' || (piece.kind === 'WALL' && (!isSetIn(piece) || piece.thing === 'WINDOW'))))

const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

/** What cannot be reached from the edge of the map without going through a wall or a door. */
const enclosed = (map: BattleMap, walls: Region) => {
  const open = everywhere(map).without(walls)
  const edge = open.all.filter(({ x, y }) => x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1)
  const reached = new Set(edge.map(({ x, y }) => `${x},${y}`))
  for (const { x, y } of edge) {
    for (const [dx, dy] of BESIDE) {
      const next = { x: x + dx, y: y + dy }
      if (!open.has(next.x, next.y) || reached.has(`${next.x},${next.y}`)) continue
      reached.add(`${next.x},${next.y}`)
      edge.push(next)
    }
  }
  return Region.of(open.all.filter(({ x, y }) => !reached.has(`${x},${y}`)).map((spot) => ({ ...spot, w: 1, h: 1 })))
}

const isWalledIn = (map: BattleMap, { x, y, w, h }: BattleMap['rooms'][number], walls: Region) => {
  const inside = Region.of([{ x, y, w, h }])
  const around = inside.all.flatMap((spot) => BESIDE
    .map(([dx, dy]) => ({ from: spot, to: { x: spot.x + dx, y: spot.y + dy } }))
    .filter(({ to }) => !inside.has(to.x, to.y) && to.x >= 0 && to.y >= 0 && to.x < map.width && to.y < map.height))
  const walled = around.filter(({ from, to }) => walls.has(from.x, from.y) || walls.has(to.x, to.y))
  return around.length > 0 && walled.length >= around.length * MOSTLY
}

/** When in doubt there is a roof: a dry street is never wrong, rain in a bedroom is. */
const roofOver = (map: BattleMap, walls: Region) => {
  const inside = enclosed(map, walls)
  const isOutdoors = NATURE.has(map.ground) || (!UNDER_A_ROOF.has(map.ground) && (!inside.isEmpty || map.pieces.some(({ thing }) => OUTDOORS.has(thing))))
  if (!isOutdoors) return everywhere(map)
  return inside.with(Region.of(map.rooms.filter((room) => UNDER_A_ROOF.has(room.ground) || isWalledIn(map, room, walls))).without(walls))
}

const LOOKS: Record<Ground, readonly [modern: Look, fantastic: Look]> = {
  CONCRETE: ['works', 'dungeon'], ASPHALT: ['city', 'dungeon'], TILE: ['works', 'dungeon'], METAL: ['works', 'dungeon'], WOOD: ['hearth', 'hearth'], FLAGSTONE: ['dungeon', 'dungeon'],
  GRASS: ['meadow', 'meadow'], DIRT: ['meadow', 'meadow'], CAVE: ['cave', 'cave'], SAND: ['desert', 'desert'], SNOW: ['frost', 'frost'],
}

const hourOf = (pieces: Piece[]): Hour => {
  if (pieces.some(({ kind }) => kind === 'LIGHT')) return 'night'
  return pieces.some(({ state }) => state === 'BURNING') ? 'dusk' : 'day'
}

const floatingIn = (ground: Ground, hour: Hour, isOpen: boolean): Air['floating'] => {
  if (!isOpen) return 'dust'
  if (ground === 'SAND') return 'sand'
  if (ground === 'GRASS') return hour === 'night' ? 'fireflies' : 'pollen'
  return ground === 'SNOW' ? null : 'dust'
}

const mistOver = (ground: Ground, hour: Hour, falling: Air['falling'], isOpen: boolean) => {
  if (!isOpen) return { CAVE: 0.4, FLAGSTONE: 0.26 }[ground as string] ?? 0.1
  if (falling === 'rain') return 0.55
  if (hour === 'day') return ground === 'SNOW' ? 0.12 : 0
  if (hour === 'dusk') return 0.2
  return ground === 'SAND' ? 0.15 : ground === 'SNOW' ? 0.3 : 0.5
}

/** Worked out from what the map already knows, so that every screen sees the same sky. */
export const airOf = (map: BattleMap, era: 'modern' | 'fantastic'): Air => {
  const walls = wallsOf(map.pieces)
  const roofed = roofOver(map, walls)
  const isOpen = everywhere(map).without(walls).without(roofed).all.length >= map.width * map.height * WORTH_IT
  const hour = isOpen || !map.pieces.some(({ thing }) => thing === 'LAVA') ? hourOf(map.pieces) : 'night'
  const rains = era === 'modern' && hour === 'night' && (map.ground === 'ASPHALT' || map.ground === 'CONCRETE')
  const falling = !isOpen ? null : map.ground === 'SNOW' ? 'snow' : rains ? 'rain' : null
  return {
    hour, falling, look: LOOKS[map.ground][era === 'modern' ? 0 : 1],
    floating: falling === 'rain' ? null : floatingIn(map.ground, hour, isOpen),
    mist: mistOver(map.ground, hour, falling, isOpen),
    roofed: isOpen ? roofed : everywhere(map),
  }
}

/** For things shown by themselves, and for pictures of places nobody here knows anything about. */
export const calm = (pieces: Piece[], look: Look): Air => ({ hour: hourOf(pieces), look, falling: null, floating: null, mist: 0, roofed: Region.of([]) })
