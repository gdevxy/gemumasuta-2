import type { Piece, PieceKind, Thing } from '@/api/contract'

/** Something that can stand on a map, with the size it usually has, in metres. */
export interface Model { kind: PieceKind; thing: Thing | null; name: string; w: number; h: number }

const model = (kind: PieceKind, thing: Thing | null, name: string, w: number, h: number): Model => ({ kind, thing, name, w, h })

const WALL = model('WALL', null, 'Wall', 4, 1)
const DOOR = model('DOOR', null, 'Door', 1, 1)
const WATER = model('WATER', null, 'Water', 4, 3)
const LAMP = model('LIGHT', null, 'Lamp', 1, 1)
const CRATES = model('COVER', 'CRATE', 'Crates', 2, 2)
const CAR = model('VEHICLE', 'CAR', 'Car', 4, 2)
const TRUCK = model('VEHICLE', 'TRUCK', 'Truck', 8, 3)

export const SHELVES: { name: string; models: Model[] }[] = [
  { name: 'Building', models: [WALL, DOOR, model('WALL', 'WINDOW', 'Window', 2, 1), model('DOOR', 'GATE', 'Gate', 4, 1), model('WALL', 'FENCE', 'Fence', 4, 1), model('COVER', 'PILLAR', 'Pillar', 1, 1)] },
  { name: 'Storage', models: [CRATES, model('COVER', 'CONTAINER', 'Container', 6, 2), model('COVER', 'BARREL', 'Barrel', 1, 1), model('COVER', 'SHELF', 'Shelf', 4, 1)] },
  { name: 'Furniture', models: [model('COVER', 'DESK', 'Desk', 2, 1), model('COVER', 'TABLE', 'Table', 3, 2), model('COVER', 'COUNTER', 'Counter', 4, 1), model('COVER', 'SOFA', 'Sofa', 3, 1), model('COVER', 'BED', 'Bed', 2, 1)] },
  { name: 'Machines', models: [model('COVER', 'SERVER', 'Servers', 3, 1), model('COVER', 'MACHINE', 'Machine', 3, 2), model('COVER', 'TANK', 'Tank', 2, 2)] },
  { name: 'Outside', models: [model('COVER', 'TREE', 'Tree', 2, 2), model('COVER', 'BUSH', 'Bush', 2, 1), WATER, model('COVER', 'BARRIER', 'Barrier', 3, 1), model('COVER', 'RUBBLE', 'Rubble', 2, 1)] },
  { name: 'Vehicles', models: [CAR, model('VEHICLE', 'VAN', 'Van', 5, 2), TRUCK, model('VEHICLE', 'AIRCRAFT', 'Aircraft', 10, 7)] },
  { name: 'Lights', models: [LAMP, model('LIGHT', 'NEON', 'Neon', 2, 1), model('LIGHT', 'FIRE', 'Fire', 1, 1)] },
]

const ALL = SHELVES.flatMap(({ models }) => models)
const LONG_VEHICLE = 6

const plainest = ({ kind, w, h }: Piece): Model => {
  if (kind === 'COVER') return CRATES
  if (kind === 'VEHICLE') return Math.max(w, h) >= LONG_VEHICLE ? TRUCK : CAR
  return { WALL, DOOR, WATER, LIGHT: LAMP }[kind]
}

/** Maps from before things had a look of their own only say what kind a piece is. */
export const modelOf = (piece: Piece): Model =>
  ALL.find(({ kind, thing }) => kind === piece.kind && thing === piece.thing && thing !== null) ?? plainest(piece)

export const pieceOf = ({ kind, thing }: Pick<Model, 'kind' | 'thing'>, place: Pick<Piece, 'x' | 'y' | 'w' | 'h'>, variant = 0): Piece =>
  ({ kind, thing, ...place, state: null, note: '', variant })
