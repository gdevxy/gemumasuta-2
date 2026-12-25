import type { BattleMap, Fight, Piece, PieceKind } from '@/api/contract'

export interface Cell { x: number; y: number }
export type Item = { type: 'piece' | 'foe' | 'spot'; index: number }

export const LARGEST = { width: 40, height: 30 }
export const SMALLEST = { width: 6, height: 6 }

export const PIECE_NAMES: Record<PieceKind, string> = {
  WALL: 'Wall',
  COVER: 'Cover',
  VEHICLE: 'Vehicle',
  DOOR: 'Door',
  WATER: 'Water',
  LIGHT: 'Light',
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)

export const between = (from: Cell, to: Cell) => ({
  x: Math.min(from.x, to.x),
  y: Math.min(from.y, to.y),
  w: Math.abs(from.x - to.x) + 1,
  h: Math.abs(from.y - to.y) + 1,
})

export const insideMap = ({ width, height }: Pick<BattleMap, 'width' | 'height'>, { x, y }: Cell): Cell => ({
  x: clamp(x, 0, width - 1),
  y: clamp(y, 0, height - 1),
})

function fit(map: Pick<BattleMap, 'width' | 'height'>, piece: Piece): Piece {
  const w = clamp(piece.w, 1, map.width)
  const h = clamp(piece.h, 1, map.height)
  return { ...piece, w, h, x: clamp(piece.x, 0, map.width - w), y: clamp(piece.y, 0, map.height - h) }
}

const withPieces = (fight: Fight, pieces: Piece[]): Fight => ({ ...fight, map: { ...fight.map, pieces } })
const at = <T>(items: T[], index: number, update: (item: T) => T) => items.map((item, position) => (position === index ? update(item) : item))

export const addPiece = (fight: Fight, piece: Piece) => withPieces(fight, [...fight.map.pieces, fit(fight.map, piece)])

export function moveBy(fight: Fight, { type, index }: Item, dx: number, dy: number): Fight {
  const { map } = fight
  const shift = <T extends Cell>(cell: T): T => ({ ...cell, ...insideMap(map, { x: cell.x + dx, y: cell.y + dy }) })
  if (type === 'foe') return { ...fight, foes: at(fight.foes, index, shift) }
  if (type === 'spot') return { ...fight, playerSpots: at(fight.playerSpots, index, shift) }
  return withPieces(fight, at(map.pieces, index, (piece) => fit(map, { ...piece, x: piece.x + dx, y: piece.y + dy })))
}

/** Grows or shrinks towards the right and the bottom, and stops at the edge of the map. */
export const growBy = (fight: Fight, index: number, dw: number, dh: number): Fight =>
  withPieces(
    fight,
    at(fight.map.pieces, index, (piece) => ({
      ...piece,
      w: clamp(piece.w + dw, 1, fight.map.width - piece.x),
      h: clamp(piece.h + dh, 1, fight.map.height - piece.y),
    })),
  )

export const turn = (fight: Fight, index: number): Fight =>
  withPieces(fight, at(fight.map.pieces, index, (piece) => fit(fight.map, { ...piece, w: piece.h, h: piece.w })))

export function removeItem(fight: Fight, { type, index }: Item): Fight {
  const others = <T>(items: T[]) => items.filter((_, position) => position !== index)
  if (type === 'foe') return { ...fight, foes: others(fight.foes) }
  if (type === 'spot') return { ...fight, playerSpots: others(fight.playerSpots) }
  return withPieces(fight, others(fight.map.pieces))
}

/** Pieces beyond the new edge are cut off, people step back onto the map. */
export function resizeMap(fight: Fight, size: Pick<BattleMap, 'width' | 'height'>): Fight {
  const width = clamp(size.width, SMALLEST.width, LARGEST.width)
  const height = clamp(size.height, SMALLEST.height, LARGEST.height)
  const stepBack = <T extends Cell>(cell: T): T => ({ ...cell, ...insideMap({ width, height }, cell) })
  return {
    ...fight,
    map: {
      ...fight.map,
      width,
      height,
      pieces: fight.map.pieces
        .filter(({ x, y }) => x < width && y < height)
        .map((piece) => ({ ...piece, w: Math.min(piece.w, width - piece.x), h: Math.min(piece.h, height - piece.y) })),
    },
    foes: fight.foes.map(stepBack),
    playerSpots: fight.playerSpots.map(stepBack),
  }
}

const SOLID: PieceKind[] = ['WALL', 'COVER', 'VEHICLE', 'WATER']

/** The free square closest to the middle of the map. */
export function freeCell({ map, foes, playerSpots }: Fight): Cell {
  const taken = ({ x, y }: Cell) =>
    [...foes, ...playerSpots].some((other) => other.x === x && other.y === y) ||
    map.pieces.some((piece) => SOLID.includes(piece.kind) && x >= piece.x && x < piece.x + piece.w && y >= piece.y && y < piece.y + piece.h)
  const middle = { x: Math.floor(map.width / 2), y: Math.floor(map.height / 2) }
  const distance = ({ x, y }: Cell) => Math.hypot(x - middle.x, y - middle.y)
  const cells = Array.from({ length: map.width * map.height }, (_, index) => ({ x: index % map.width, y: Math.floor(index / map.width) }))
  return cells.filter((cell) => !taken(cell)).sort((one, other) => distance(one) - distance(other))[0] ?? middle
}

export function blankFight(players: number): Fight {
  const map: BattleMap = { width: 16, height: 10, ground: 'CONCRETE', pieces: [] }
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
