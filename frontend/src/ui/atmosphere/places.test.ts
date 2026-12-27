import type { Mood } from '@/api/contract'
import { happeningsOf } from './places'

const MOODS: Mood[] = ['STREET', 'INTERIOR', 'INDUSTRIAL', 'CLINICAL', 'OPEN_ROAD', 'SKYLINE', 'TAVERN', 'VILLAGE', 'FOREST', 'MOUNTAINS', 'DUNGEON', 'HALL']
const ANCHORED = /\b(fire|flame|embers|hum|breathe|beacon|window|rays|smoke|wet|drift|traffic|fireflies)\(/

it('rains in the city and snows in the mountains', () => {
  expect(happeningsOf('STREET', 'street')).toContain('rain(')
  expect(happeningsOf('SKYLINE', 'city')).toContain('rain(')
  expect(happeningsOf('MOUNTAINS', 'mountains')).toContain('snow(')
  expect(happeningsOf('TAVERN', 'tavern')).not.toMatch(/\b(rain|snow)\(/)
})

it('lights the fires that are in the picture', () => {
  expect(happeningsOf('HALL', 'hall').match(/flame\(/g)).toHaveLength(4)
  expect(happeningsOf('DUNGEON', 'dungeon')).toContain('flame(')
})

it.each(MOODS)('puts no lights or water into a picture of a %s that it does not know', (mood) => {
  const happenings = happeningsOf(mood, null)
  expect(happenings).toMatch(/\b(rain|snow|mist|dust)\(/)
  expect(happenings).not.toMatch(ANCHORED)
})
