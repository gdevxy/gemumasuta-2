import type { BattleMap } from '@/api/contract'
import { piece } from '@/test/data/piece'
import { type AreaPlace, isCaught, nameSpotOf, squaresOf, wallBefore } from './area'

const map: BattleMap = { width: 12, height: 12, ground: 'TILE', pieces: [], rooms: [], pictureId: null }
const area = (shape: AreaPlace['shape'], over: Partial<AreaPlace> = {}): AreaPlace => ({ shape, x: 6, y: 6, size: 2, width: 1, angle: 0, ...over })

it('counts the squares whose middle is inside', () => {
  expect(squaresOf(map, area('CIRCLE'))).toHaveLength(12)
  expect(squaresOf(map, area('SQUARE'))).toHaveLength(4)
  expect(squaresOf(map, area('LINE', { x: 0.5, y: 0.5, size: 5 }))).toEqual([1, 2, 3, 4, 5].map((x) => ({ x, y: 0 })))
  expect(squaresOf(map, area('LINE', { x: 0.5, y: 4.5, size: 3, width: 2 }))).toHaveLength(6)
})

it('is as wide as it is far in every direction', () => {
  const cones = [0, 90, 180, 270].map((angle) => squaresOf(map, area('CONE', { x: 5.5, y: 5.5, size: 4, angle })).length)
  expect(new Set(cones).size).toBe(1)
})

it('leaves out what lies beside the map', () => {
  expect(squaresOf(map, area('SQUARE', { x: -1, y: -1 }))).toEqual([{ x: 0, y: 0 }])
})

it('catches somebody large by any of their squares', () => {
  expect(isCaught(area('SQUARE'), { x: 4, y: 4, space: 3 })).toBe(true)
  expect(isCaught(area('SQUARE'), { x: 4, y: 4, space: 2 })).toBe(false)
})

it('says when a wall stands in between', () => {
  const walled = { ...map, pieces: [piece('WALL', 8, 0, 1, 12)] }
  expect(wallBefore(walled, area('CIRCLE', { size: 5 }), { x: 10, y: 6 })?.kind).toBe('WALL')
  expect(wallBefore(walled, area('CIRCLE', { size: 5 }), { x: 4, y: 6 })).toBeNull()
})

it('writes its name where nobody stands', () => {
  const squares = squaresOf(map, area('SQUARE', { x: 2, y: 2, size: 7 }))
  expect(nameSpotOf(squares, [])).toEqual({ x: 5, y: 5 })
  expect(nameSpotOf(squares, [{ x: 5, y: 5 }])?.y).not.toBe(5)
  expect(nameSpotOf([], [])).toBeNull()
})
