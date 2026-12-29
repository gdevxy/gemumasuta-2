import type { Mood } from '@/api/contract'
import type { Feeling } from './pictures'
import { happeningsOf } from './places'

const MOODS: Mood[] = ['STREET', 'INTERIOR', 'INDUSTRIAL', 'CLINICAL', 'OPEN_ROAD', 'SKYLINE', 'TAVERN', 'VILLAGE', 'FOREST', 'MOUNTAINS', 'DUNGEON', 'HALL', 'SALON', 'CRYPT', 'CLUB', 'CEMETERY', 'FLAT']
const FALLING = /\b(rain|snow|leaves)\(/
const at = (time: Feeling['time'], season: Feeling['season'] = 'SUMMER', weather: Feeling['weather'] = 'CLEAR'): Feeling => ({ time, season, weather })

it('lets the weather of a scene happen outside', () => {
  expect(happeningsOf('STREET', at('DAY', 'SPRING', 'RAIN'), [])).toContain('rain(')
  expect(happeningsOf('VILLAGE', at('NIGHT', 'WINTER', 'SNOW'), [])).toContain('snow(')
  expect(happeningsOf('FOREST', at('MORNING', 'AUTUMN', 'FOG'), [])).toContain('mist(')
  expect(happeningsOf('STREET', at('DAY'), [])).not.toMatch(FALLING)
})

it('keeps the weather out of rooms', () => {
  expect(happeningsOf('TAVERN', at('DAY', 'WINTER', 'SNOW'), [])).not.toMatch(FALLING)
})

it('gives every season something of its own among trees', () => {
  expect(happeningsOf('FOREST', at('DAY', 'AUTUMN'), [])).toContain('leaves(')
  expect(happeningsOf('FOREST', at('DAY', 'SPRING'), [])).toContain('leaves(')
  expect(happeningsOf('FOREST', at('NIGHT', 'SUMMER'), [])).toContain('fireflies(')
  expect(happeningsOf('FOREST', at('NIGHT', 'WINTER'), [])).not.toMatch(/fireflies|leaves\(/)
})

it('moves the fires and lamps that are in the picture', () => {
  const happenings = happeningsOf('HALL', at('NIGHT'), [['fire', 300, 200, 9], ['neon', 600, 150, 20]])
  expect(happenings.match(/\bfire\(/g)).toHaveLength(1)
  expect(happenings.match(/\bhum\(/g)).toHaveLength(1)
  expect(happenings).toContain('vec2(300.0, 200.0)')
})

it.each(MOODS)('never rains or snows in a picture that somebody brought for a %s', (mood) => {
  expect(happeningsOf(mood, null, [])).toContain('dust(')
  expect(happeningsOf(mood, null, [])).not.toMatch(FALLING)
})
