import { BufferGeometry, Float32BufferAttribute, PlaneGeometry, Shape, ShapeGeometry, Vector2 } from 'three'
import type { BattleMap, Ground, Piece } from '@/api/contract'
import { chance as chanceAt, Region, type Spot } from '../geometry'
import { runsAcross } from '../Structure'
import { chanceOf, type Kit } from './kit'
import { floorSurface } from './surfaces'
import { along, type Era } from './things'

export const WALL = 1.2
const RAISED = 0.3
const STONE = ['#8b8579', '#7a766d', '#989183', '#6f6d68'] as const
const TIMBER = '#4c301b'
const IRON = '#4b4d50'

const floorAt = ({ rooms, ground }: BattleMap, { x, y }: Spot) =>
  rooms.findLast((room) => x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h)?.ground ?? ground

/** Walls belong to the floor beside them. */
const besideWall = (map: BattleMap, walls: Region, { x, y }: Spot): Ground => {
  const beside = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx = 0, dy = 0]) => ({ x: x + dx, y: y + dy }))
    .filter((spot) => spot.x >= 0 && spot.y >= 0 && spot.x < map.width && spot.y < map.height && !walls.has(spot.x, spot.y))
  const grounds = beside.map((spot) => floorAt(map, spot))
  return grounds.find((ground) => ground !== map.ground) ?? map.ground
}

const flat = (kit: Kit, x: number, z: number, w: number, d: number, y: number, surface: number) => {
  const plane = new PlaneGeometry(w, d)
  plane.rotateX(-Math.PI / 2)
  kit.put(plane, surface, { at: [x + w / 2, y, z + d / 2], color: '#ffffff' })
}

const NATURAL: ReadonlySet<Ground> = new Set(['DIRT', 'GRASS', 'SAND', 'SNOW', 'CAVE'])
const STEP = 0.1

/** Paths and meadows end where the plants say so. The seam runs out over the ground around them, and never over another floor. */
const fringe = (kit: Kit, map: BattleMap, room: BattleMap['rooms'][number], blocked: Region, surface: number) => {
  const chance = chanceOf(room.x * 31 + room.y * 17 + room.w)
  const [slow, quick] = [chance(0, 6), chance(0, 6)]
  const sides = [
    { from: [room.x, room.y], go: [1, 0], out: [0, -1], long: room.w }, { from: [room.x + room.w, room.y], go: [0, 1], out: [1, 0], long: room.h },
    { from: [room.x + room.w, room.y + room.h], go: [-1, 0], out: [0, 1], long: room.w }, { from: [room.x, room.y + room.h], go: [0, -1], out: [-1, 0], long: room.h },
  ] as const
  let walked = 0
  const outline = sides.flatMap(({ from: [x, y], go: [gx, gy], out: [ox, oy], long }) => Array.from({ length: Math.round(long / STEP) + 1 }, (_, index) => {
    const [px, py] = [x + gx * index * STEP, y + gy * index * STEP]
    const beside = { x: Math.floor(px + ox * 0.5 + gx * 0.01), y: Math.floor(py + oy * 0.5 + gy * 0.01) }
    const open = beside.x >= 0 && beside.y >= 0 && beside.x < map.width && beside.y < map.height && !blocked.has(beside.x, beside.y)
    walked += STEP
    const wide = open ? 0.17 + 0.1 * Math.sin(walked * 1.9 + slow) + 0.05 * Math.sin(walked * 6.1 + quick) + chance(-0.02, 0.05) : 0
    return new Vector2(px + ox * wide, -(py + oy * wide))
  }))
  const shape = new ShapeGeometry(new Shape(outline))
  shape.rotateX(-Math.PI / 2)
  kit.put(shape, surface, { at: [0, 0.001, 0], color: '#ffffff' })
}

const rowsOf = (region: Region) => region.all.filter(({ x, y }) => !region.has(x - 1, y)).map(({ x, y }) => {
  let end = x + 1
  while (region.has(end, y)) end++
  return { x, y, w: end - x }
})

const grass = (kit: Kit, spots: Spot[]) => {
  const blades = spots.length > 700 ? 45 : 85
  const points = new Float32Array(spots.length * blades * 9)
  const normals = new Float32Array(points.length)
  let at = 0
  spots.forEach(({ x, y }, square) => {
    const chance = chanceOf(square + 3)
    for (let blade = 0; blade < blades; blade++) {
      const [px, pz] = [x + chance(), y + chance()]
      const [angle, lean, high] = [chance(0, 6.3), chance(0.03, 0.12), chance(0.05, 0.15) * (0.6 + chanceAt(Math.floor(px * 1.5), Math.floor(pz * 1.5)))]
      const [dx, dz] = [Math.cos(angle) * 0.013, Math.sin(angle) * 0.013]
      points.set([px - dx, 0, pz - dz, px + dx, 0, pz + dz, px - dz * lean * 60, high, pz + dx * lean * 60], at)
      normals.set([0, 1, 0, 0, 1, 0, 0, 1, 0], at)
      at += 9
    }
  })
  const shape = new BufferGeometry()
  shape.setAttribute('position', new Float32BufferAttribute(points, 3))
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  kit.add(shape, { color: '#5a6b26', of: 'leaf' })
}

const PEBBLES: Partial<Record<Ground, { colors: readonly [string, ...string[]]; many: number; size: number }>> = {
  DIRT: { colors: ['#6b5a45', '#5a4c3b', '#75654f'], many: 2.2, size: 0.04 }, CAVE: { colors: ['#6f6a66', '#57534f', '#858079'], many: 6, size: 0.08 },
  SAND: { colors: ['#a78b63', '#8f7854', '#bfa67c'], many: 1.2, size: 0.05 }, FLAGSTONE: { colors: ['#6f6a5f', '#5b574e'], many: 0.7, size: 0.035 },
  GRASS: { colors: ['#7d7a70', '#8f8b7e'], many: 0.35, size: 0.07 }, SNOW: { colors: ['#6b6a68'], many: 0.2, size: 0.09 },
}

const litter = (kit: Kit, spots: Spot[], ground: Ground, height: number) => {
  const { colors, many, size } = PEBBLES[ground] ?? {}
  if (!colors || !many || !size) return
  const chance = chanceOf(spots.length + ground.length)
  for (const { x, y } of spots) {
    for (let left = many; left > 0; left--) {
      if (left < 1 && chance() > left) break
      const big = size * chance(0.3, 1) * (chance() > 0.93 ? 2 : 1)
      kit.lump([big, big * 0.6, big * chance(0.7, 1)], { at: [x + chance(), height + big * 0.2, y + chance()], turn: [0, chance(0, 6), 0], color: colors[Math.floor(chance(0, colors.length - 0.01))] ?? colors[0], of: 'stone' }, { chance, detail: 0, rough: 0.25 })
    }
  }
}

const BASINS = {
  WATER: { deep: 0.22, floor: '#0d3a42', of: 'water' }, LAVA: { deep: 0.2, floor: '#ffffff', of: 'lava' }, CHASM: { deep: 3.4, floor: '#17161a', of: 'rock' },
} as const

const basins = (kit: Kit, pieces: Piece[], era: Era) => {
  const bank = era === 'modern' ? '#5f6664' : '#6a6356'
  for (const [name, { deep, floor, of }] of Object.entries(BASINS)) {
    const region = Region.of(pieces.filter(({ kind, thing }) => kind === 'WATER' && (thing ?? 'WATER') === name))
    for (const { x, y, w } of rowsOf(region)) {
      const plane = new PlaneGeometry(w, 1)
      plane.rotateX(-Math.PI / 2)
      kit.add(plane, { at: [x + w / 2, -deep, y + 0.5], color: floor, of })
    }
    const chance = chanceOf(region.all.length + 5)
    for (const { x, y } of region.all) {
      for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        if (region.has(x + dx, y + dz)) continue
        const [wide, thick] = [1.04, 0.1]
        kit.box(dx ? thick : wide, deep + 0.03, dz ? thick : wide, { at: [x + 0.5 + dx * 0.52, -deep / 2 + (era === 'modern' ? 0.005 : -0.03), y + 0.5 + dz * 0.52], color: bank, of: 'rock' }, 0.02)
        for (let stone = 0; stone < (era === 'modern' ? 3 : 9); stone++) {
          const size = chance(0.05, 0.17)
          const [slide, out] = [chance(-0.52, 0.52), chance(0.42, 0.55)]
          kit.lump([size, size * 0.6, size], { at: [x + 0.5 + dx * out + (dz ? slide : 0), name === 'CHASM' ? -0.03 : -deep * 0.35 * chance(0, 1), y + 0.5 + dz * out + (dx ? slide : 0)], color: bank, of: 'rock' }, { chance, detail: 1 })
        }
      }
    }
  }
}

const walls = (kit: Kit, map: BattleMap, region: Region, era: Era) => {
  for (const { x, y } of region.all) {
    const ground = besideWall(map, region, { x, y })
    const chance = chanceOf(x * 31 + y * 57 + 1)
    const [cx, cz] = [x + 0.5, y + 0.5]
    const open = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const).filter(([dx, dz]) => !region.has(x + dx, y + dz))
    if (era === 'modern') {
      const color = ground === 'METAL' ? '#59646a' : ground === 'TILE' ? '#87918f' : '#6c7371'
      kit.box(1, WALL, 1, { at: [cx, WALL / 2, cz], color, of: ground === 'METAL' ? 'metal' : 'plaster' }, 0)
      for (const [dx, dz] of open) kit.box(dx ? 0.1 : 1.02, 0.06, dz ? 0.1 : 1.02, { at: [cx + dx * 0.46, WALL + 0.02, cz + dz * 0.46], color: '#a9b1ab', of: 'stone' }, 0.012)
    } else if (ground === 'CAVE') {
      kit.box(1, WALL * 0.8, 1, { at: [cx, WALL * 0.4, cz], color: '#4d4945', of: 'rock' }, 0)
      for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.22], [-0.22, 0.25], [0.25, 0.25]] as const) {
        kit.lump([chance(0.33, 0.44), chance(0.42, 0.6), chance(0.33, 0.44)], { at: [cx + dx, WALL * 0.72, cz + dz], turn: [0, chance(0, 6), 0], color: chance() > 0.5 ? '#6b655e' : '#5b5651', of: 'rock' }, { chance, detail: 2, rough: 0.13 })
      }
    } else if (ground === 'WOOD') {
      kit.box(1, WALL * 0.9, 1, { at: [cx, WALL * 0.45, cz], color: '#8f8266', of: 'plaster' }, 0)
      const lying = open.some(([, dz]) => dz) || open.length === 0
      for (const row of [-0.36, -0.12, 0.12, 0.36]) {
        const [high, edge] = [chance(0.13, 0.17), Math.abs(row) > 0.3]
        kit.box(lying ? 1 : 0.225, edge ? high + 0.07 : high, lying ? 0.225 : 1, { at: [cx + (lying ? 0 : row), WALL * 0.9 + high / 2, cz + (lying ? row : 0)], color: edge ? '#6d4a2b' : (['#54371d', '#5f4024', '#4a3019'][Math.floor(chance(0, 2.99))] ?? TIMBER), of: 'wood' }, 0.02)
      }
      if (open.some(([dx]) => dx) && open.some(([, dz]) => dz)) kit.box(0.42, 0.34, 0.42, { at: [cx, WALL, cz], color: '#6d4a2b', of: 'wood' }, 0.04)
    } else {
      kit.box(1, WALL * 0.92, 1, { at: [cx, WALL * 0.46, cz], color: '#3f3c37', of: 'stone' }, 0)
      const lying = open.some(([, dz]) => dz) || open.length === 0
      for (const row of [-0.33, 0, 0.33]) {
        const split = chance(-0.16, 0.16)
        for (const [from, to] of [[-0.5, split], [split, 0.5]] as const) {
          const [long, at, high] = [to - from, (from + to) / 2, chance(0.16, 0.24)]
          kit.box(lying ? long * 0.965 : 0.318, high, lying ? 0.318 : long * 0.965, {
            at: [cx + (lying ? at : row), WALL * 0.92 + high / 2 - 0.03, cz + (lying ? row : at)], turn: [chance(-0.02, 0.02), chance(-0.03, 0.03), chance(-0.02, 0.02)],
            color: STONE[Math.floor(chance(0, 3.99))] ?? STONE[0], of: 'stone',
          }, 0.045)
        }
      }
    }
  }
}

const inWall = (kit: Kit, piece: Piece, solid: Region, build: (long: number, deep: number) => void) => {
  const across = runsAcross(piece, solid)
  kit.within(piece.x + piece.w / 2, piece.y + piece.h / 2, across ? 0 : 90, () => build(across ? piece.w : piece.h, across ? piece.h : piece.w))
}

const posts = (kit: Kit, long: number, deep: number, era: Era) => {
  for (const side of [-1, 1]) kit.box(0.12, WALL + 0.06, Math.min(deep, 1) * 0.62, { at: [side * (long / 2 - 0.05), WALL / 2 + 0.03, 0], color: era === 'modern' ? '#79858a' : TIMBER, of: era === 'modern' ? 'metal' : 'wood' })
}

const leaf = (kit: Kit, long: number, { thing }: Piece, era: Era) => {
  const wooden = era === 'fantastic'
  const thick = thing === 'GATE' ? 0.16 : 0.11
  if (!wooden) {
    kit.box(long, 1.08, thick, { at: [long / 2, 0.55, 0], color: thing === 'GATE' ? '#8a6a2c' : '#5f7f86', of: 'painted' }, 0.02)
    if (thing === 'GATE') for (const { at } of along(long, 0.3)) kit.box(0.05, 1.12, thick + 0.04, { at: [long / 2 + at, 0.56, 0], color: '#6d5322', of: 'painted' }, 0.01)
  } else {
    for (const { at, size } of along(long, 0.22)) kit.box(size * 0.96, 1.08, thick, { at: [long / 2 + at, 0.55, 0], color: '#7a4f2a', of: 'wood' }, 0.015)
    for (const at of [0.2, 0.8]) kit.box(0.07, 1.1, thick + 0.03, { at: [long * at, 0.56, 0], color: IRON, of: 'metal' }, 0.01)
  }
  kit.lump([0.045, 0.045, thick * 0.9], { at: [long - 0.12, 1.02, 0], color: '#b58a3c', of: 'metal' }, { chance: () => 0 })
}

const door = (kit: Kit, piece: Piece, solid: Region, era: Era) => inWall(kit, piece, solid, (long, deep) => {
  posts(kit, long, deep, era)
  kit.box(long, 0.03, Math.min(deep, 1) * 0.6, { at: [0, 0.012, 0], color: era === 'modern' ? '#5b6568' : '#6f6a5f', of: era === 'modern' ? 'metal' : 'stone' }, 0.01)
  const chance = chanceOf(piece.x + piece.y * 3)
  if (piece.state === 'BROKEN') {
    for (let index = 0; index < 13; index++) kit.box(chance(0.15, 0.5), 0.05, 0.11, { at: [chance(-0.45, 0.45) * long, 0.05, chance(-0.2, 0.7)], turn: [0, chance(0, 6), 0], color: era === 'modern' ? '#5f7f86' : '#7a4f2a', of: era === 'modern' ? 'painted' : 'wood' })
    return
  }
  if (piece.thing === 'PORTCULLIS') {
    const height = piece.state === 'OPEN' ? WALL + 0.02 : 0.58
    if (piece.state === 'OPEN') return kit.box(long - 0.1, 0.05, 0.09, { at: [0, height, 0], color: IRON, of: 'metal' })
    for (const { at } of along(long - 0.16, 0.2)) kit.box(0.065, 1.15, 0.065, { at: [at, height, 0], color: IRON, of: 'metal' }, 0.015)
    for (const y of [0.3, 0.7, 1.1]) kit.box(long - 0.1, 0.06, 0.1, { at: [0, y, 0], color: IRON, of: 'metal' }, 0.015)
    return
  }
  const double = long >= 2
  const size = (double ? long / 2 : long) - 0.1
  const turned = piece.state === 'OPEN' ? 84 : 0
  kit.within(-long / 2 + 0.08, 0, turned, () => leaf(kit, size, piece, era))
  if (double) kit.within(long / 2 - 0.08, 0, 180 - turned, () => leaf(kit, size, piece, era))
})

const windowIn = (kit: Kit, piece: Piece, solid: Region, era: Era) => inWall(kit, piece, solid, (long, deep) => {
  const [color, of] = era === 'modern' ? ['#7d8583', 'plaster'] as const : ['#8b8579', 'stone'] as const
  kit.box(long, 0.5, deep * 0.98, { at: [0, 0.25, 0], color, of }, 0.01)
  posts(kit, long, deep, era)
  const chance = chanceOf(piece.x * 5 + piece.y)
  if (piece.state === 'BROKEN') {
    for (let index = 0; index < 22; index++) kit.box(chance(0.04, 0.14), 0.01, chance(0.03, 0.09), { at: [chance(-0.45, 0.45) * long, 0.51, chance(-0.4, 0.4)], turn: [0, chance(0, 6), 0], color: '#9cc7cf', of: 'glass' }, 0)
    return
  }
  kit.box(long - 0.14, 0.62, 0.05, { at: [0, 0.8, 0], color: '#7fb0bb', of: 'glass' }, 0)
  for (const { at } of along(long, 0.5)) kit.box(0.045, 0.64, 0.09, { at: [at, 0.82, 0], color: era === 'modern' ? '#3a4448' : TIMBER, of: era === 'modern' ? 'metal' : 'wood' }, 0.01)
})

const fence = (kit: Kit, piece: Piece, solid: Region, era: Era) => inWall(kit, piece, solid, (long, deep) => {
  const chance = chanceOf(piece.x * 7 + piece.y * 3)
  if (piece.state === 'BROKEN') {
    for (let index = 0; index < 9 * long; index++) kit.box(chance(0.2, 0.6), 0.05, 0.06, { at: [chance(-0.5, 0.5) * long, 0.05, chance(-0.4, 0.4) * deep], turn: [0, chance(-0.9, 0.9), 0], color: era === 'modern' ? '#8d9a9b' : '#6d4a2b', of: era === 'modern' ? 'metal' : 'wood' })
    return
  }
  if (piece.thing === 'PALISADE') {
    for (const { at } of along(long, 0.27)) {
      const high = chance(1, 1.2)
      kit.rod(0.14, high, { at: [at, high / 2, chance(-0.03, 0.03)], color: '#6d5238', of: 'bark' }, { sides: 10 })
      kit.cone(0.14, 0.26, { at: [at, high + 0.13, 0], color: '#a98556', of: 'wood' })
    }
    kit.box(long, 0.09, 0.08, { at: [0, 0.8, 0.17], color: '#59391f', of: 'wood' })
    return
  }
  for (const { at } of [...along(long, 1.4), { at: -long / 2 + 0.06 }, { at: long / 2 - 0.06 }]) kit.rod(era === 'modern' ? 0.04 : 0.065, 0.95, { at: [at, 0.47, 0], color: era === 'modern' ? '#a4adb2' : '#6d4a2b', of: era === 'modern' ? 'metal' : 'bark' }, { sides: 9 })
  if (era === 'fantastic') {
    for (const y of [0.45, 0.8]) kit.box(long, 0.07, 0.05, { at: [0, y, 0.03], turn: [0, chance(-0.02, 0.02), 0], color: '#7a5a39', of: 'wood' })
    return
  }
  for (const y of [0.05, 0.9]) kit.rod(0.02, long, { at: [0, y, 0], turn: [0, 0, Math.PI / 2], color: '#a4adb2', of: 'metal' }, { sides: 6 })
  for (const { at } of along(long, 0.13)) for (const lean of [-1, 1]) kit.box(0.012, 1, 0.012, { at: [at, 0.47, 0], turn: [lean * 0.12, 0, lean * 0.5], color: '#a4adb2', of: 'metal' }, 0)
})

const isSetIn = ({ thing }: Piece) => thing === 'WINDOW' || thing === 'FENCE' || thing === 'PALISADE'

export const structure = (kit: Kit, map: BattleMap, era: Era, picture: boolean) => {
  const { pieces, rooms } = map
  const wet = Region.of(pieces.filter(({ kind }) => kind === 'WATER'))
  const openings = Region.of(pieces.filter((piece) => piece.kind === 'DOOR' || isSetIn(piece)))
  const holes = pieces.filter((piece) => piece.kind === 'WALL' && !isSetIn(piece) && piece.state === 'BROKEN')
  const solid = Region.of(pieces.filter((piece) => piece.kind === 'WALL' && !isSetIn(piece))).without(openings).without(Region.of(holes))
  const inside = Region.of(rooms)
  const lay = (area: { x: number; y: number; w: number; h: number; ground: Ground }, height: number, indoors: boolean, without: Region) => {
    const dry = Region.of([area]).without(wet).without(without)
    for (const { x, y, w } of rowsOf(dry)) flat(kit, x, y, w, 1, height, floorSurface(area.ground, { indoors, picture }))
    if (picture) return
    const bare = dry.without(solid).all
    if (area.ground === 'GRASS') grass(kit, bare)
    litter(kit, bare, area.ground, height)
  }
  lay({ x: 0, y: 0, w: map.width, h: map.height, ground: map.ground }, 0, false, inside)
  rooms.forEach((room, index) => {
    lay(room, room.raised ? RAISED : 0.002, true, Region.of(rooms.slice(index + 1)))
    if (!room.raised) {
      if (!picture && NATURAL.has(room.ground)) fringe(kit, map, room, Region.of([...rooms.slice(0, index), ...rooms.slice(index + 1), ...pieces.filter(({ kind }) => kind === 'WATER')]), floorSurface(room.ground, { indoors: true, picture }))
      return
    }
    const color = era === 'modern' ? '#59646a' : '#6d6a62'
    for (const z of [room.y, room.y + room.h]) kit.box(room.w, RAISED + 0.03, 0.1, { at: [room.x + room.w / 2, RAISED / 2, z], color, of: era === 'modern' ? 'metal' : 'stone' })
    for (const x of [room.x, room.x + room.w]) kit.box(0.1, RAISED + 0.03, room.h, { at: [x, RAISED / 2, room.y + room.h / 2], color, of: era === 'modern' ? 'metal' : 'stone' })
  })
  basins(kit, pieces, era)
  walls(kit, map, solid, era)
  for (const piece of pieces) {
    if (piece.kind === 'DOOR') door(kit, piece, solid, era)
    else if (piece.thing === 'WINDOW') windowIn(kit, piece, solid, era)
    else if (piece.kind === 'WALL' && isSetIn(piece)) fence(kit, piece, solid, era)
  }
  return { holes }
}
