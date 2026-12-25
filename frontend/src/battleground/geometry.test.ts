import type { BattleMap, Piece } from '@/api/contract'
import { Region, drawnSpots, insideMap, metresBetween, squareAt } from './geometry'

const map: BattleMap = { width: 4, height: 3, ground: 'TILE', pieces: [], rooms: [], pictureId: null }
const wall = (x: number, y: number, w: number, h: number): Piece => ({ kind: 'WALL', thing: null, x, y, w, h, state: null, note: '', variant: null })

it('measures in whole metres', () => {
  expect(metresBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  expect(metresBetween({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe(1)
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
