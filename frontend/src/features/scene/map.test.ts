import type { Fight } from '@/api/contract'
import { piece } from '@/test/data/piece'
import { addPiece, addRoom, between, draw, blankFight, freeCell, growBy, moveBy, removeItem, resizeMap, turn, withFoes } from './map'

const fight = (): Fight => ({
  ...blankFight(2),
  map: { width: 10, height: 8, ground: 'WOOD', pieces: [piece('WALL', 0, 0, 10, 1), piece('COVER', 6, 5, 3, 2)], rooms: [], pictureId: null },
  foes: [{ personId: 'guard', name: 'Guard', x: 9, y: 7 }],
})

test('a drag in any direction covers the same squares', () => {
  expect(between({ x: 4, y: 5 }, { x: 2, y: 3 })).toEqual({ x: 2, y: 3, w: 3, h: 3 })
  expect(between({ x: 2, y: 3 }, { x: 2, y: 3 })).toEqual({ x: 2, y: 3, w: 1, h: 1 })
})

test('nothing can be moved off the map', () => {
  expect(moveBy(fight(), { type: 'piece', index: 1 }, 50, 50).map.pieces[1]).toMatchObject({ x: 7, y: 6 })
  expect(moveBy(fight(), { type: 'foe', index: 0 }, 5, -50).foes[0]).toMatchObject({ x: 9, y: 0 })
  expect(moveBy(fight(), { type: 'spot', index: 0 }, -5, 0).playerSpots[0]).toMatchObject({ x: 0, y: 1 })
})

test('a piece grows up to the edge and never disappears', () => {
  expect(growBy(fight(), { type: 'piece', index: 1 }, 9, 9).map.pieces[1]).toMatchObject({ x: 6, y: 5, w: 4, h: 3 })
  expect(growBy(fight(), { type: 'piece', index: 1 }, -9, -9).map.pieces[1]).toMatchObject({ w: 1, h: 1 })
})

test('turning a piece keeps it on the map', () => {
  const tall = addPiece(fight(), piece('WALL', 1, 7, 5, 1))
  expect(turn(tall, { type: 'piece', index: 2 }).map.pieces[2]).toMatchObject({ x: 1, y: 3, w: 1, h: 5 })
})

test('a smaller map cuts pieces and brings people back onto it', () => {
  const small = resizeMap(fight(), { width: 7, height: 6 })
  expect(small.map.pieces).toEqual([
    piece('WALL', 0, 0, 7, 1),
    piece('COVER', 6, 5, 1, 1),
  ])
  expect(small.foes[0]).toMatchObject({ x: 6, y: 5 })
})

test('a map stays within its limits', () => {
  expect(resizeMap(fight(), { width: 99, height: 1 }).map).toMatchObject({ width: 40, height: 6 })
})

test('somebody new gets a free square', () => {
  const crowded = addPiece(fight(), piece('WATER', 4, 3, 3, 2))
  const { x, y } = freeCell(crowded)
  expect(x >= 4 && x < 7 && y >= 3 && y < 5).toBe(false)
})

test('taking something off the map leaves the rest', () => {
  expect(removeItem(fight(), { type: 'piece', index: 0 }).map.pieces).toHaveLength(1)
  expect(removeItem(fight(), { type: 'foe', index: 0 }).foes).toEqual([])
})

test('a drawn room gets four walls around its floor', () => {
  const { pieces, rooms } = addRoom(fight(), { x: 2, y: 2, w: 5, h: 4 }, true).map
  expect(pieces.slice(2)).toMatchObject([{ x: 2, y: 2, w: 5, h: 1 }, { x: 2, y: 5, w: 5, h: 1 }, { x: 2, y: 3, w: 1, h: 2 }, { x: 6, y: 3, w: 1, h: 2 }])
  expect(rooms).toMatchObject([{ x: 3, y: 3, w: 3, h: 2, unexplored: false }])
})

test('a floor without walls stays as drawn', () => {
  const { pieces, rooms } = draw(fight(), 'FLOOR', { x: 2, y: 2, w: 2, h: 6 }).map
  expect(pieces).toHaveLength(2)
  expect(rooms).toMatchObject([{ x: 2, y: 2, w: 2, h: 6 }])
})

test('a tap puts a thing down in its usual size, a drag decides', () => {
  const car = { kind: 'VEHICLE', thing: 'CAR', name: 'Car', w: 4, h: 2 } as const
  expect(draw(fight(), car, { x: 8, y: 3, w: 1, h: 1 }).map.pieces.at(-1)).toMatchObject({ thing: 'CAR', x: 6, y: 3, w: 4, h: 2 })
  expect(draw(fight(), car, { x: 1, y: 3, w: 2, h: 5 }).map.pieces.at(-1)).toMatchObject({ x: 1, y: 3, w: 2, h: 5 })
})

it('keeps all of a large creature on the map', () => {
  expect(moveBy(fight(), { type: 'foe', index: 0 }, 50, 50, () => 2).foes[0]).toMatchObject({ x: fight().map.width - 2, y: fight().map.height - 2 })
})

test('somebody alone keeps their name, and several are numbered from where the last ones stopped', () => {
  const rat = { id: 'rat', name: 'Rope rat', group: false }
  const one = withFoes(fight(), rat)
  expect(one.foes.at(-1)?.name).toBe('Rope rat')
  const more = withFoes(one, rat, 2)
  expect(more.foes.slice(-2).map(({ name }) => name)).toEqual(['Rope rat 2', 'Rope rat 3'])
  expect(new Set(more.foes.map(({ x, y }) => `${x} ${y}`)).size).toBe(more.foes.length)
})
