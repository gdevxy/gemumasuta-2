import recorded from '../../../../src/test/resources/recorded-games/vampire-5e.json' with { type: 'json' }
import { vampire, vampireProfile, vampireStory } from './vampire'

it.each(recorded.fights)('fights like the backend with $sheet', ({ sheet, profile }) => {
  expect(vampireProfile(vampire.key, sheet as unknown as Record<string, string>)).toEqual(profile)
})

it('only has scenes in places of the game', () => {
  for (const { mood } of vampireStory.session.scenes) expect(vampire.battlefield.scenery.moods).toContain(mood)
})
