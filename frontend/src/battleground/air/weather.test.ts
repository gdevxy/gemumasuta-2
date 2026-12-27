import type { BattleMap, Room } from '@/api/contract'
import { piece } from '@/test/data/piece'
import { airOf } from './weather'

const map = (more: Partial<BattleMap>): BattleMap => ({ width: 12, height: 10, ground: 'ASPHALT', pieces: [], rooms: [], pictureId: null, ...more })
const room = (more: Partial<Room>): Room => ({ name: '', x: 3, y: 3, w: 5, h: 4, ground: 'CONCRETE', unexplored: false, raised: false, ...more })
const house = (x: number, y: number, w: number, h: number) => [piece('WALL', x, y, w, 1), piece('WALL', x, y + h - 1, w, 1), piece('WALL', x, y, 1, h), piece('WALL', x + w - 1, y, 1, h)]
const lamp = piece('LIGHT', 1, 1, 1, 1)

it('rains on a street at night, and never by day', () => {
  expect(airOf(map({ pieces: [lamp] }), 'modern').falling).toBe('rain')
  expect(airOf(map({}), 'modern').falling).toBeNull()
})

it('stays dry inside a house, also behind an open door and below a broken wall', () => {
  const walls = house(2, 2, 7, 6)
  const { roofed, falling } = airOf(map({ pieces: [lamp, ...walls, piece('DOOR', 4, 7, 1, 1, { state: 'OPEN' }), piece('WALL', 6, 2, 1, 1, { state: 'BROKEN' })] }), 'modern')
  expect(falling).toBe('rain')
  expect(roofed.has(5, 5)).toBe(true)
  expect(roofed.has(0, 0)).toBe(false)
  expect(roofed.all).toHaveLength(5 * 4)
})

it('rains into what only a fence surrounds', () => {
  const yard = house(2, 2, 7, 6).map((wall) => ({ ...wall, thing: 'FENCE' as const }))
  expect(airOf(map({ pieces: [lamp, ...yard] }), 'modern').roofed.isEmpty).toBe(true)
})

it('keeps a room dry that the edge of the map cuts open', () => {
  const walls = [piece('WALL', 0, 5, 6, 1), piece('WALL', 5, 0, 1, 6)]
  const hall = room({ x: 0, y: 0, w: 5, h: 5 })
  expect(airOf(map({ pieces: [lamp, ...walls], rooms: [hall] }), 'modern').roofed.has(2, 2)).toBe(true)
  expect(airOf(map({ pieces: [lamp], rooms: [hall] }), 'modern').roofed.has(2, 2)).toBe(false)
})

it('takes wooden and tiled floors for rooms, even without walls', () => {
  expect(airOf(map({ ground: 'SNOW', rooms: [room({ ground: 'WOOD' })] }), 'fantastic').roofed.has(4, 4)).toBe(true)
})

it('has no weather in halls, caves and dungeons', () => {
  for (const ground of ['TILE', 'WOOD', 'METAL', 'CAVE', 'FLAGSTONE', 'CONCRETE'] as const) {
    expect(airOf(map({ ground, pieces: [lamp] }), 'modern')).toMatchObject({ falling: null, floating: 'dust' })
  }
  expect(airOf(map({ pieces: [lamp, ...house(0, 0, 12, 10)] }), 'modern').falling).toBeNull()
})

it('snows on snow, by day and by night', () => {
  expect(airOf(map({ ground: 'SNOW' }), 'fantastic')).toMatchObject({ falling: 'snow', hour: 'day', look: 'frost' })
  expect(airOf(map({ ground: 'SNOW', pieces: [lamp] }), 'fantastic')).toMatchObject({ falling: 'snow', hour: 'night' })
})

it('fills a meadow with pollen by day and with fireflies at night', () => {
  expect(airOf(map({ ground: 'GRASS' }), 'fantastic').floating).toBe('pollen')
  expect(airOf(map({ ground: 'GRASS', pieces: [lamp] }), 'fantastic').floating).toBe('fireflies')
})

it('makes a fire turn day into dusk, but not into rain', () => {
  expect(airOf(map({ pieces: [piece('COVER', 4, 4, 1, 1, { state: 'BURNING' })] }), 'modern')).toMatchObject({ hour: 'dusk', falling: null })
})
