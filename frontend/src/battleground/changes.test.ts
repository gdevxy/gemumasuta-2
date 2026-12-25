import { piece } from '@/test/data/piece'
import { changesOf, conditionOf } from './changes'
import { modelOf, pieceOf, SHELVES } from './models'

const labels = (...of: Parameters<typeof piece>) => changesOf(piece(...of)).map(({ label }) => label)

it('offers what can happen now, and never what already happened', () => {
  expect(labels('DOOR', 0, 0, 1, 1)).toEqual(['Open it', 'Lock it', 'Break it down'])
  expect(labels('DOOR', 0, 0, 1, 1, { state: 'LOCKED' })).toEqual(['Open it', 'Unlock it', 'Break it down'])
  expect(labels('LIGHT', 0, 0, 1, 1, { state: 'OFF' })).toEqual(['Switch it on', 'Shoot it out'])
  expect(labels('COVER', 0, 0, 1, 1, { thing: 'BARREL' })).toEqual(['Set on fire', 'Blow it up'])
  expect(labels('VEHICLE', 0, 0, 9, 5, { state: 'ABSENT' })).toEqual(['It arrives'])
  expect(labels('WALL', 0, 0, 12, 1)).toEqual([])
})

it('knows every thing on the shelves again', () => {
  for (const model of SHELVES.flatMap(({ models }) => models)) expect(modelOf(pieceOf(model, { x: 0, y: 0, w: model.w, h: model.h })).name).toBe(model.name)
})

it('gives the pieces of older maps the look that fits them best', () => {
  expect(modelOf(piece('VEHICLE', 0, 0, 4, 2)).name).toBe('Car')
  expect(modelOf(piece('VEHICLE', 0, 0, 3, 8)).name).toBe('Truck')
  expect(modelOf(piece('COVER', 0, 0, 1, 1)).name).toBe('Crates')
  expect(conditionOf(piece('DOOR', 0, 0, 1, 1))).toBe('closed')
})
