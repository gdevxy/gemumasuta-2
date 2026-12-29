import { existsSync } from 'node:fs'
import type { Mood } from '@/api/contract'
import { lightsIn } from './lights'
import { addressOf, type Feeling, pictureOf } from './pictures'

const MOODS: Mood[] = ['STREET', 'INTERIOR', 'INDUSTRIAL', 'CLINICAL', 'OPEN_ROAD', 'SKYLINE', 'TAVERN', 'VILLAGE', 'FOREST', 'MOUNTAINS', 'DUNGEON', 'HALL', 'SALON', 'CRYPT', 'CLUB', 'CEMETERY', 'FLAT']
const TIMES: Feeling['time'][] = ['MORNING', 'DAY', 'EVENING', 'NIGHT']
const SEASONS: Feeling['season'][] = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER']
const WEATHERS: Feeling['weather'][] = ['CLEAR', 'RAIN', 'SNOW', 'FOG']
const EVERY = TIMES.flatMap((time) => SEASONS.flatMap((season) => WEATHERS.map((weather) => ({ time, season, weather }))))

it.each(MOODS)('has a picture of a %s for every atmosphere, in every size', (mood) => {
  const pictures = [...new Set(EVERY.map((atmosphere) => pictureOf(mood, atmosphere)))]
  const missing = pictures.flatMap((picture) => [addressOf(picture), addressOf(picture, 'medium'), addressOf(picture, 'small')]).filter((address) => !existsSync(`public${address}`))
  expect(missing).toEqual([])
})

it('knows where the fires of a picture are', () => {
  expect(lightsIn('tavern/evening-summer-clear').map(([kind]) => kind)).toContain('fire')
  expect(lightsIn('dungeon/night-summer-clear').map(([kind]) => kind)).toContain('fire')
  expect(lightsIn('nowhere')).toEqual([])
})
