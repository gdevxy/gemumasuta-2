import { games } from '../test/data/games'
import { faceOf } from '.'

it.each(games)('$name knows how it looks, with places its scenes can have', ({ key, battlefield, words }) => {
  const face = faceOf(key)
  for (const mood of [face.front, face.work, ...face.covers]) expect(battlefield.scenery.moods).toContain(mood)
  expect(face.badlyHurt).toBe(words.badlyHurt)
})

it('lends a face to a game it does not know', () => {
  expect(faceOf('a-game-from-tomorrow')).toBe(faceOf())
})
