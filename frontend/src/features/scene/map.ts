import type { BattleMap, Fight, Ground, Id, Person, Piece, PieceKind, Room } from '@/api/contract'
import { covers, type Model, pieceOf } from '@/battleground'

export interface Cell { x: number; y: number }
export type Item = { type: 'piece' | 'room' | 'foe' | 'spot'; index: number }
/** What the next drag on the map does. */
export type Tool = 'MOVE' | 'ROOM' | 'FLOOR' | Model

type Block = Pick<Piece, 'x' | 'y' | 'w' | 'h'>

export const LARGEST = { width: 40, height: 30 }
export const SMALLEST = { width: 6, height: 6 }

export const GROUNDS: Record<Ground, string> = {
  CONCRETE: 'Concrete',
  ASPHALT: 'Asphalt',
  TILE: 'Tiles',
  WOOD: 'Wood',
  GRASS: 'Grass',
  METAL: 'Metal',
  FLAGSTONE: 'Flagstones',
  DIRT: 'Earth',
  CAVE: 'Cave',
  SAND: 'Sand',
  SNOW: 'Snow',
}

/** Keeps a choice that was made before, also where the game would not offer it. */
export const withCurrent = <T,>(offered: T[], current: T) => (offered.includes(current) ? offered : [...offered, current])

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)

export const between = (from: Cell, to: Cell) => ({
  x: Math.min(from.x, to.x),
  y: Math.min(from.y, to.y),
  w: Math.abs(from.x - to.x) + 1,
  h: Math.abs(from.y - to.y) + 1,
})

/** How many squares somebody is wide, by the id of the person. */
export type SpaceOf = (personId: Id) => number

export const insideMap = ({ width, height }: Pick<BattleMap, 'width' | 'height'>, { x, y }: Cell, space = 1): Cell => ({
  x: clamp(x, 0, width - space),
  y: clamp(y, 0, height - space),
})

function fit<T extends Block>(map: Pick<BattleMap, 'width' | 'height'>, block: T): T {
  const w = clamp(block.w, 1, map.width)
  const h = clamp(block.h, 1, map.height)
  return { ...block, w, h, x: clamp(block.x, 0, map.width - w), y: clamp(block.y, 0, map.height - h) }
}

const withPieces = (fight: Fight, pieces: Piece[]): Fight => ({ ...fight, map: { ...fight.map, pieces } })
const at = <T>(items: T[], index: number, update: (item: T) => T) => items.map((item, position) => (position === index ? update(item) : item))

const withRooms = (fight: Fight, rooms: Room[]): Fight => ({ ...fight, map: { ...fight.map, rooms } })

export const addPiece = (fight: Fight, piece: Piece) => withPieces(fight, [...fight.map.pieces, fit(fight.map, piece)])

/** A tap puts down the usual size, a drag decides for itself. */
export const addModel = (fight: Fight, model: Model, block: Block) => {
  const { w, h } = block.w * block.h === 1 ? model : block
  return addPiece(fight, pieceOf(model, { ...block, w, h }, fight.map.pieces.length))
}

const SMALLEST_WALLED = 3
const USUAL_ROOM = 5

const INDOORS: Partial<Record<Ground, Ground>> = { CONCRETE: 'TILE', ASPHALT: 'TILE', GRASS: 'WOOD', DIRT: 'WOOD', SAND: 'WOOD', SNOW: 'WOOD' }
const OUTDOORS: Partial<Record<Ground, Ground>> = { ASPHALT: 'CONCRETE', GRASS: 'DIRT', DIRT: 'GRASS', SNOW: 'DIRT', CAVE: 'FLAGSTONE' }

/** Laid with something else than the ground around it, so that it can be seen. */
const addFloor = (fight: Fight, block: Block, isIndoors: boolean) =>
  withRooms(fight, [...fight.map.rooms, { ...fit(fight.map, block), name: '', ground: (isIndoors ? INDOORS : OUTDOORS)[fight.map.ground] ?? fight.map.ground, unexplored: false, raised: false }])

/** Four walls with a floor between them. Too small for walls, it is only the floor. */
export function addRoom(fight: Fight, drawn: Block, walled: boolean): Fight {
  const { x, y, w, h } = fit(fight.map, drawn.w * drawn.h === 1 ? { ...drawn, w: USUAL_ROOM, h: USUAL_ROOM } : drawn)
  if (!walled || w < SMALLEST_WALLED || h < SMALLEST_WALLED) return addFloor(fight, { x, y, w, h }, false)
  const walls: Block[] = [{ x, y, w, h: 1 }, { x, y: y + h - 1, w, h: 1 }, { x, y: y + 1, w: 1, h: h - 2 }, { x: x + w - 1, y: y + 1, w: 1, h: h - 2 }]
  const pieces = walls.map((wall) => pieceOf({ kind: 'WALL', thing: null }, wall))
  return addFloor(withPieces(fight, [...fight.map.pieces, ...pieces]), { x: x + 1, y: y + 1, w: w - 2, h: h - 2 }, true)
}

export const draw = (fight: Fight, tool: Exclude<Tool, 'MOVE'>, block: Block): Fight =>
  typeof tool === 'string' ? addRoom(fight, block, tool === 'ROOM') : addModel(fight, tool, block)

export const lastDrawn = ({ map }: Fight, tool: Tool): Item =>
  typeof tool === 'string' ? { type: 'room', index: map.rooms.length - 1 } : { type: 'piece', index: map.pieces.length - 1 }

export const changePiece = (fight: Fight, index: number, change: Partial<Piece>) => withPieces(fight, at(fight.map.pieces, index, (piece) => ({ ...piece, ...change })))
export const changeRoom = (fight: Fight, index: number, change: Partial<Room>) => withRooms(fight, at(fight.map.rooms, index, (room) => ({ ...room, ...change })))

const reshape = (fight: Fight, { type, index }: Item, change: <T extends Block>(block: T) => T): Fight =>
  type === 'room' ? withRooms(fight, at(fight.map.rooms, index, change)) : withPieces(fight, at(fight.map.pieces, index, change))

export function moveBy(fight: Fight, { type, index }: Item, dx: number, dy: number, spaceOf: SpaceOf = () => 1): Fight {
  const { map } = fight
  const shifted = (cell: Cell, space?: number) => insideMap(map, { x: cell.x + dx, y: cell.y + dy }, space)
  if (type === 'foe') return { ...fight, foes: at(fight.foes, index, (foe) => ({ ...foe, ...shifted(foe, spaceOf(foe.personId)) })) }
  if (type === 'spot') return { ...fight, playerSpots: at(fight.playerSpots, index, (spot) => ({ ...spot, ...shifted(spot) })) }
  return reshape(fight, { type, index }, (block) => fit(map, { ...block, x: block.x + dx, y: block.y + dy }))
}

/** Grows or shrinks towards the right and the bottom, and stops at the edge of the map. */
export const growBy = (fight: Fight, item: Item, dw: number, dh: number): Fight =>
  reshape(fight, item, (block) => ({
    ...block,
    w: clamp(block.w + dw, 1, fight.map.width - block.x),
    h: clamp(block.h + dh, 1, fight.map.height - block.y),
  }))

export const turn = (fight: Fight, item: Item): Fight =>
  reshape(fight, item, (block) => fit(fight.map, { ...block, w: block.h, h: block.w }))

export function removeItem(fight: Fight, { type, index }: Item): Fight {
  const others = <T>(items: T[]) => items.filter((_, position) => position !== index)
  if (type === 'foe') return { ...fight, foes: others(fight.foes) }
  if (type === 'spot') return { ...fight, playerSpots: others(fight.playerSpots) }
  if (type === 'room') return withRooms(fight, others(fight.map.rooms))
  return withPieces(fight, others(fight.map.pieces))
}

/** Pieces beyond the new edge are cut off, people step back onto the map. */
export function resizeMap(fight: Fight, size: Pick<BattleMap, 'width' | 'height'>, spaceOf: SpaceOf = () => 1): Fight {
  const width = clamp(size.width, SMALLEST.width, LARGEST.width)
  const height = clamp(size.height, SMALLEST.height, LARGEST.height)
  const cut = <T extends Block>(blocks: T[]) => blocks
    .filter(({ x, y }) => x < width && y < height)
    .map((block) => ({ ...block, w: Math.min(block.w, width - block.x), h: Math.min(block.h, height - block.y) }))
  return {
    ...fight,
    map: {
      ...fight.map,
      width,
      height,
      pieces: cut(fight.map.pieces),
      rooms: cut(fight.map.rooms),
    },
    foes: fight.foes.map((foe) => ({ ...foe, ...insideMap({ width, height }, foe, spaceOf(foe.personId)) })),
    playerSpots: fight.playerSpots.map((spot) => ({ ...spot, ...insideMap({ width, height }, spot) })),
  }
}

const SOLID: PieceKind[] = ['WALL', 'COVER', 'VEHICLE', 'WATER']

/** The free square closest to the middle of the map. */
export function freeCell({ map, foes, playerSpots }: Fight): Cell {
  const taken = ({ x, y }: Cell) =>
    [...foes, ...playerSpots].some((other) => other.x === x && other.y === y) ||
    map.pieces.some((piece) => SOLID.includes(piece.kind) && covers(piece, { x, y }))
  const middle = { x: Math.floor(map.width / 2), y: Math.floor(map.height / 2) }
  const distance = ({ x, y }: Cell) => Math.hypot(x - middle.x, y - middle.y)
  const cells = Array.from({ length: map.width * map.height }, (_, index) => ({ x: index % map.width, y: Math.floor(index / map.width) }))
  return cells.filter((cell) => !taken(cell)).sort((one, other) => distance(one) - distance(other))[0] ?? middle
}

/** Those who are there more than once are told apart by a number. */
export const withFoes = (fight: Fight, { id, name, group }: Pick<Person, 'id' | 'name' | 'group'>, count = 1): Fight =>
  Array.from({ length: count }).reduce<Fight>((grown) => {
    const twins = grown.foes.filter(({ personId }) => personId === id).length
    return { ...grown, foes: [...grown.foes, { personId: id, name: group || count > 1 || twins > 0 ? `${name} ${twins + 1}` : name, ...freeCell(grown) }] }
  }, fight)

export function blankFight(players: number, ground: Ground = 'CONCRETE'): Fight {
  const map: BattleMap = { width: 16, height: 10, ground, pieces: [], rooms: [], pictureId: null }
  return {
    name: '',
    begin: '',
    plan: '',
    twist: '',
    endings: [
      { when: 'The players win', text: '' },
      { when: 'The players fall back', text: '' },
    ],
    map,
    foes: [],
    playerSpots: Array.from({ length: Math.max(1, players) }, (_, index) => ({ x: 1 + Math.floor(index / 8), y: 1 + (index % 8) })),
  }
}
