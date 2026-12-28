import { sameKindOfPage } from './SessionMenu'

test('another session opens on the same kind of page', () => {
  expect(sameKindOfPage('/sessions/one', 'two')).toBe('/sessions/two')
  expect(sameKindOfPage('/sessions/one/play', 'two')).toBe('/sessions/two/play')
  expect(sameKindOfPage('/sessions/one/afterwards', 'two')).toBe('/sessions/two/afterwards')
})

test('what belongs to one session alone leads to the nearest page of the other', () => {
  expect(sameKindOfPage('/sessions/one/fight/a-battle', 'two')).toBe('/sessions/two/play')
  expect(sameKindOfPage('/sessions/one/scenes/a-scene', 'two')).toBe('/sessions/two')
  expect(sameKindOfPage('/campaigns/story/people', 'two')).toBe('/sessions/two')
})
