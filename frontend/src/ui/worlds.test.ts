import { games } from '../test/data/games'
import { worldOf } from './worlds'

it.each(games)('$name knows how it looks, with places its scenes can have', ({ key, battlefield, words }) => {
  const world = worldOf(key)
  for (const mood of [world.front, world.work, ...world.covers]) expect(battlefield.scenery.moods).toContain(mood)
  expect(world.badlyHurt).toBe(words.badlyHurt)
})
