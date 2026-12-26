import type { BattleMap, Piece } from '@/api/contract'
import { Region, drawnSpots, distanceBetween, insideMap, inUnits, inWords, METRES, nearest, squareAt } from './geometry'

const map: BattleMap = { width: 4, height: 3, ground: 'TILE', pieces: [], rooms: [], pictureId: null }
const wall = (x: number, y: number, w: number, h: number): Piece => ({ kind: 'WALL', thing: null, x, y, w, h, state: null, note: '', variant: null })

const FEET = { unit: 'ft', perSquare: 5, straightDiagonals: true }

it('measures the way the game does', () => {
  expect(distanceBetween(METRES, { x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  expect(distanceBetween(METRES, { x: 0, y: 0 }, { x: 1, y: 1 })).toBe(1)
  expect(distanceBetween(FEET, { x: 0, y: 0 }, { x: 3, y: 4 })).toBe(20)
  expect([inUnits(FEET, 20), inWords(FEET, 20), inWords(METRES, 1)]).toEqual(['20 ft', '20 feet', '1 metre'])
})

it('measures from the side of a large one that is closest', () => {
  expect(nearest({ x: 2, y: 2, space: 3 }, { x: 8, y: 3 })).toEqual([{ x: 4, y: 3 }, { x: 8, y: 3 }])
  expect(distanceBetween(FEET, { x: 2, y: 2, space: 3 }, { x: 5, y: 5 })).toBe(5)
  expect(distanceBetween(FEET, { x: 5, y: 5 }, { x: 2, y: 2, space: 3 })).toBe(5)
})

it('puts a large one down around the point it was dropped on', () => {
  expect(squareAt(map, { x: 100, y: 100 }, 2)).toEqual({ x: 1, y: 1 })
  expect(squareAt(map, { x: 199, y: 149 }, 2)).toEqual({ x: 2, y: 1 })
})

it('keeps every place on the map', () => {
  expect(insideMap(map, { x: -2, y: 9 })).toEqual({ x: 0, y: 2 })
  expect(squareAt(map, { x: 149, y: 51 })).toEqual({ x: 2, y: 1 })
  expect(squareAt(map, { x: 9999, y: -5 })).toEqual({ x: 3, y: 0 })
})

it('draws touching walls as one shape', () => {
  const region = Region.of([wall(0, 0, 2, 1), wall(2, 0, 1, 1)])
  expect(region.fill).toBe('M0 0H150V50H0Z')
  expect(region.shadedEdges.match(/v/g)).toHaveLength(1)
})

it('opens a wall where a door stands', () => {
  const door: Piece = { ...wall(1, 0, 1, 1), kind: 'DOOR' }
  const open = Region.of([wall(0, 0, 3, 1)]).without(Region.of([door]))
  expect(open.has(1, 0)).toBe(false)
  expect(open.fill).toBe('M0 0H50V50H0ZM100 0H150V50H100Z')
})

it('fans out tokens that share a square', () => {
  const spots = drawnSpots([{ id: 'a', x: 1, y: 1 }, { id: 'b', x: 1, y: 1 }, { id: 'c', x: 2, y: 1 }])
  expect(spots.get('a')).not.toEqual(spots.get('b'))
  expect(spots.get('c')).toEqual({ x: 125, y: 75 })
})
