import type { Mood } from '@/api/contract'
import { atmosphereOf, changed, chosen, pictureOf, type Feeling, variesIn } from './pictures'

const EVENING_RAIN: Feeling = { time: 'EVENING', season: 'AUTUMN', weather: 'RAIN' }

it('shows a place outside in its time, season and weather', () => {
  expect(pictureOf('STREET', EVENING_RAIN)).toBe('street/evening-autumn-rain')
  expect(pictureOf('OPEN_ROAD', { time: 'DAY', season: 'WINTER', weather: 'SNOW' })).toBe('open_road/day-winter-snow')
})

it('shows only the time of day through the windows of a room', () => {
  expect(pictureOf('TAVERN', EVENING_RAIN)).toBe('tavern/evening-summer-clear')
})

it('shows a place without windows as it always is', () => {
  expect(pictureOf('DUNGEON', EVENING_RAIN)).toBe('dungeon/night-summer-clear')
})

it('lets a scene without an atmosphere keep one that suits its place', () => {
  expect(atmosphereOf('STREET', null, 'scene-1')).toEqual(atmosphereOf('STREET', null, 'scene-1'))
  const looks = new Set(Array.from({ length: 30 }, (_, index) => pictureOf('FOREST', atmosphereOf('FOREST', null, `scene-${index}`))))
  expect(looks.size).toBeGreaterThan(1)
  expect(atmosphereOf('STREET', EVENING_RAIN, 'scene-1')).toEqual(EVENING_RAIN)
})

it('prefers the hours of a game where nobody named one', () => {
  const seeds = ['', ...Array.from({ length: 30 }, (_, index) => `scene-${index}`)]
  const hoursOf = (mood: Mood, hours: Feeling['time'][]) => new Set(seeds.map((seed) => atmosphereOf(mood, null, seed, hours).time))
  expect(hoursOf('STREET', ['NIGHT', 'EVENING'])).toEqual(new Set(['NIGHT']))
  expect(hoursOf('VILLAGE', ['NIGHT', 'EVENING'])).toEqual(new Set(['EVENING']))
  expect(hoursOf('MOUNTAINS', ['NIGHT'])).toEqual(new Set(['NIGHT']))
  expect(new Set(seeds.map((seed) => atmosphereOf('STREET', null, seed, ['NIGHT']).weather)).size).toBeGreaterThan(1)
  expect(atmosphereOf('STREET', EVENING_RAIN, 'scene-1', ['NIGHT'])).toEqual(EVENING_RAIN)
  expect(chosen('STREET', null, { weather: 'SNOW' }, '', ['EVENING'])).toEqual({ time: 'EVENING', season: 'WINTER', weather: 'SNOW' })
  expect(chosen('HALL', null, {}, '', ['EVENING']).time).toBe('EVENING')
})

it('brings winter with the snow, and ends the snow with the winter', () => {
  const snow = changed(EVENING_RAIN, { weather: 'SNOW' })
  expect(snow).toEqual({ time: 'EVENING', season: 'WINTER', weather: 'SNOW' })
  expect(changed(snow, { season: 'SPRING' })).toEqual({ time: 'EVENING', season: 'SPRING', weather: 'CLEAR' })
  expect(changed(snow, { time: 'DAY' })).toEqual({ time: 'DAY', season: 'WINTER', weather: 'SNOW' })
})

it('keeps the snow of an assistant that named another season, whatever is chosen next', () => {
  const now = atmosphereOf('VILLAGE', { time: 'NIGHT', season: 'SUMMER', weather: 'SNOW' })
  expect(now).toEqual({ time: 'NIGHT', season: 'WINTER', weather: 'SNOW' })
  expect(changed(now, { time: 'DAY' })).toEqual({ time: 'DAY', season: 'WINTER', weather: 'SNOW' })
})

it('fills what nobody said with the usual look of the place', () => {
  const usual = atmosphereOf('STREET', null, 'scene-1')
  expect(atmosphereOf('STREET', { time: 'DAY', season: null, weather: null }, 'scene-1')).toEqual({ ...usual, time: 'DAY' })
  expect(atmosphereOf('STREET', { time: 'DAY', season: 'SPRING', weather: null }, 'scene-1')).toEqual({ ...usual, time: 'DAY', season: 'SPRING' })
})

it('lets a season that was told win over the usual snow', () => {
  const snowy = Array.from({ length: 30 }, (_, index) => `scene-${index}`).find((seed) => atmosphereOf('MOUNTAINS', null, seed).weather === 'SNOW')
  expect(snowy).toBeDefined()
  expect(atmosphereOf('MOUNTAINS', { time: 'DAY', season: 'SPRING', weather: null }, snowy)).toEqual({ time: 'DAY', season: 'SPRING', weather: 'CLEAR' })
})

it('stores nothing about a room that cannot be seen there', () => {
  expect(chosen('TAVERN', null, { time: 'DAY' })).toEqual({ time: 'DAY', season: null, weather: null })
  expect(chosen('TAVERN', EVENING_RAIN, { time: 'DAY' })).toEqual({ ...EVENING_RAIN, time: 'DAY' })
  expect(chosen('STREET', EVENING_RAIN, { time: 'DAY' })).toEqual({ ...EVENING_RAIN, time: 'DAY' })
})

it('never shows snow falling in summer', () => {
  expect(pictureOf('VILLAGE', { time: 'DAY', season: 'SUMMER', weather: 'SNOW' })).toBe('village/day-winter-snow')
})

it.each<[Mood, string[]]>([
  ['FOREST', ['time', 'season', 'weather']],
  ['INTERIOR', ['time']],
  ['CLINICAL', []],
])('says what can be chosen for a %s', (mood, parts) => {
  expect(variesIn(mood)).toEqual(parts)
})
