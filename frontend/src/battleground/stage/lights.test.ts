import type { BattleMap } from '@/api/contract'
import { piece } from '@/test/data/piece'
import { Kit } from './kit'
import { lights } from './lights'

const street = (...pieces: BattleMap['pieces']): BattleMap => ({ width: 20, height: 10, ground: 'ASPHALT', pieces, rooms: [], pictureId: null })
const car = piece('VEHICLE', 8, 4, 4, 2, { thing: 'CAR' })

const beamsOn = (map: BattleMap) => {
  const cones: Parameters<typeof lights>[2] = []
  lights(new Kit(), map, cones)
  return cones.map((cone) => { cone.computeBoundingBox(); return cone.boundingBox })
}

it('gives a car two beams that lie outside of it', () => {
  const beams = beamsOn(street(car))
  expect(beams).toHaveLength(2)
  for (const beam of beams) expect((beam?.min.x ?? 0) >= 12 || (beam?.max.x ?? 99) <= 8).toBe(true)
})

it('lets no beam through a wall', () => {
  const beams = beamsOn(street(car, piece('WALL', 14, 0, 1, 10), piece('WALL', 5, 0, 1, 10)))
  expect(beams).toHaveLength(2)
  for (const beam of beams) {
    expect(beam?.max.x).toBeLessThanOrEqual(14.3)
    expect(beam?.min.x).toBeGreaterThanOrEqual(5.7)
  }
})

it('leaves a wreck dark', () => {
  expect(beamsOn(street({ ...car, state: 'BROKEN' }))).toEqual([])
})
