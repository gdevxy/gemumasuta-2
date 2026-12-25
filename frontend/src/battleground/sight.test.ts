import type { BattleMap, Piece, Room } from '@/api/contract'
import { piece } from '@/test/data/piece'
import { describeSight, sightBetween } from './sight'

const [left, right] = [{ x: 0, y: 2 }, { x: 8, y: 2 }]
const on = (pieces: Piece[], rooms: Room[] = []): BattleMap => ({ width: 10, height: 5, ground: 'TILE', pieces, rooms, pictureId: null })
const seen = (...pieces: Piece[]) => describeSight(sightBetween(on(pieces), left, right))

it('sees across open ground', () => {
  expect(seen(piece('LIGHT', 4, 2, 1, 1), piece('WATER', 5, 2, 1, 1), piece('COVER', 4, 4, 1, 1))).toBe('8 m, in the open')
})

it('names the cover, until it is gone', () => {
  const crates = piece('COVER', 4, 2, 1, 1)
  expect(seen(crates)).toBe('8 m, behind cover: crates')
  expect(seen({ ...crates, state: 'BROKEN' })).toBe('8 m, in the open')
  expect(seen({ ...crates, state: 'ABSENT' })).toBe('8 m, in the open')
  expect(seen(piece('VEHICLE', 3, 1, 4, 2, { thing: 'CAR', state: 'BROKEN' }))).toBe('8 m, behind cover: car')
})

it('is stopped by a wall, but not by a window or an open door in it', () => {
  const wall = piece('WALL', 4, 0, 1, 5)
  const door = piece('DOOR', 4, 2, 1, 1)
  expect(seen(wall)).toBe('8 m, out of sight, wall between them')
  expect(seen(wall, door)).toBe('8 m, out of sight, door between them')
  expect(seen(wall, { ...door, state: 'LOCKED' })).toContain('out of sight')
  expect(seen(wall, { ...door, state: 'OPEN' })).toBe('8 m, in the open')
  expect(seen(wall, piece('WALL', 4, 2, 1, 1, { thing: 'WINDOW' }))).toBe('8 m, behind cover: window')
  expect(seen(wall, piece('WALL', 4, 2, 1, 1, { thing: 'WINDOW', state: 'BROKEN' }))).toBe('8 m, in the open')
})

it('is the same from both ends', () => {
  const corner = on([piece('WALL', 1, 1, 1, 1)])
  const [a, b] = [{ x: 1, y: 0 }, { x: 0, y: 1 }]
  expect(describeSight(sightBetween(corner, a, b))).toBe(describeSight(sightBetween(corner, b, a)))
  for (let x = 0; x < 9; x++) for (let y = 0; y < 5; y++) {
    const map = on([piece('WALL', 4, 1, 1, 3)])
    expect(sightBetween(map, left, { x, y }).blockedBy).toBe(sightBetween(map, { x, y }, left).blockedBy)
  }
})

it('says who stands higher', () => {
  const roof: Room = { name: '', x: 7, y: 0, w: 3, h: 5, ground: 'METAL', unexplored: false, raised: true }
  expect(sightBetween(on([], [roof]), left, right).height).toBe('below')
  expect(describeSight(sightBetween(on([], [roof]), left, right))).toBe('8 m, in the open, higher up')
  expect(sightBetween(on([], [roof]), right, left).height).toBe('above')
})
