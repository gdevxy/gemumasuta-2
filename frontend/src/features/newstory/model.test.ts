import type { Outline } from '@/api/contract'
import { blankPerson, blankScene, campaignOf, EMPTY_PLAN, loadPlan, outlineByHand, sessionOf, withoutPerson } from './model'

const mara = { ...blankPerson(), id: 'mara', name: 'Mara' }
const nobody = { ...blankPerson(), id: 'nobody' }
const fight = {
  name: '',
  begin: '',
  plan: '',
  twist: '',
  endings: [],
  map: { width: 6, height: 6, ground: 'WOOD' as const, pieces: [], rooms: [], pictureId: null },
  foes: [{ personId: 'mara', name: 'Mara', x: 0, y: 0 }],
  playerSpots: [],
}
const outline: Outline = {
  ...outlineByHand('A quiet lift', 'STREET'),
  people: [mara, nobody],
  secrets: [{ id: 's1', text: 'It never stops' }, { id: 's2', text: ' ' }],
  session: { title: '', recap: '', opening: '', timeline: [], scenes: [{ ...blankScene('STREET'), people: ['mara', 'nobody'], secrets: ['s1', 's2'], fight }] },
}

test('a person who is removed leaves every scene and fight', () => {
  const [scene] = withoutPerson(outline, 'mara').session.scenes
  expect(scene?.people).toEqual(['nobody'])
  expect(scene?.fight?.foes).toEqual([])
})

test('empty people and secrets are not kept, nor mentioned in scenes', () => {
  const campaign = campaignOf('shadowrun-6e', 'fr', outline)
  expect(campaign.language).toBe('fr')
  expect(campaign.people.map(({ id }) => id)).toEqual(['mara'])
  expect(campaign.secrets.map(({ id }) => id)).toEqual(['s1'])
  expect(sessionOf(outline).scenes[0]).toMatchObject({ people: ['mara'], secrets: ['s1'] })
})

test('names left empty get one', () => {
  expect(campaignOf('shadowrun-6e', 'fr', outline).title).toBe('Untitled story')
  expect(sessionOf(outline)).toMatchObject({ title: 'Session one', scenes: [{ name: 'Untitled scene' }] })
})

test('a plan from before stories had a language goes on in the usual one', () => {
  const { language, askedIn, ...before } = { ...EMPTY_PLAN, idea: 'A quiet lift', questions: [{ question: 'Who?', suggestions: [] }], answers: ['Mara'] }
  localStorage.setItem('gemumasuta-new-story', JSON.stringify(before))
  expect(loadPlan()).toEqual({ ...before, language: null, askedIn: null })
  localStorage.clear()
})
