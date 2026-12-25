import type { Fight } from '@/api/contract'
import { addPiece, between, blankFight, freeCell, growBy, moveBy, removeItem, resizeMap, turn } from './map'

const fight = (): Fight => ({
  ...blankFight(2),
  map: { width: 10, height: 8, ground: 'WOOD', pieces: [{ kind: 'WALL', x: 0, y: 0, w: 10, h: 1 }, { kind: 'COVER', x: 6, y: 5, w: 3, h: 2 }] },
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
  expect(growBy(fight(), 1, 9, 9).map.pieces[1]).toMatchObject({ x: 6, y: 5, w: 4, h: 3 })
  expect(growBy(fight(), 1, -9, -9).map.pieces[1]).toMatchObject({ w: 1, h: 1 })
})

test('turning a piece keeps it on the map', () => {
  const tall = addPiece(fight(), { kind: 'WALL', x: 1, y: 7, w: 5, h: 1 })
  expect(turn(tall, 2).map.pieces[2]).toMatchObject({ x: 1, y: 3, w: 1, h: 5 })
})

test('a smaller map cuts pieces and brings people back onto it', () => {
  const small = resizeMap(fight(), { width: 7, height: 6 })
  expect(small.map.pieces).toEqual([
    { kind: 'WALL', x: 0, y: 0, w: 7, h: 1 },
    { kind: 'COVER', x: 6, y: 5, w: 1, h: 1 },
  ])
  expect(small.foes[0]).toMatchObject({ x: 6, y: 5 })
})

test('a map stays within its limits', () => {
  expect(resizeMap(fight(), { width: 99, height: 1 }).map).toMatchObject({ width: 40, height: 6 })
})

test('somebody new gets a free square', () => {
  const crowded = addPiece(fight(), { kind: 'WATER', x: 4, y: 3, w: 3, h: 2 })
  const { x, y } = freeCell(crowded)
  expect(x >= 4 && x < 7 && y >= 3 && y < 5).toBe(false)
})

test('taking something off the map leaves the rest', () => {
  expect(removeItem(fight(), { type: 'piece', index: 0 }).map.pieces).toHaveLength(1)
  expect(removeItem(fight(), { type: 'foe', index: 0 }).foes).toEqual([])
})
