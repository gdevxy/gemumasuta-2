import type { SuggestedParts, SuggestionCard } from '@/api/contract'
import { waitingScene, waitingSession } from '@/test/data/suggestions'
import { bringsOf, caughtUp, leftOut, newsOf, opened, partsToKeep, reworded, scenesOf, withoutPerson, withoutSecret } from './model'

const parts: SuggestedParts = waitingScene()

test('taking out a person takes them out of scenes and fights', () => {
  const fought = { ...parts, scenes: parts.scenes.map((scene) => ({ ...scene, fight: scene.fight && { ...scene.fight, foes: [{ personId: 'mira', name: 'Mira', x: 1, y: 1 }, ...scene.fight.foes] } })) }
  const { people, scenes: [scene] } = withoutPerson(fought, 'mira')
  expect(people).toEqual([])
  expect(scene?.people).toEqual(['tolliver'])
  expect(scene?.fight?.foes.map(({ name }) => name)).toEqual(['Crossword', 'Sarge', 'New boy'])
})

test('taking out a secret takes it out of scenes', () => {
  const { secrets, scenes: [scene] } = withoutSecret(parts, 'boat')
  expect(secrets).toEqual([])
  expect(scene?.secrets).toEqual(['secret-1'])
})

test('what was added meanwhile joins the changes that were already made', () => {
  const first = waitingSession()
  const reading = opened(first)
  const changed = { ...leftOut(reading, 'people', 'mira'), parts: { ...reading.parts, scenes: reading.parts.scenes.map((scene, index) => (index === 1 ? { ...scene, name: 'My name' } : scene)) } }
  const [scene] = first.scenes
  if (!scene) throw new Error('No scene')
  const grown = { ...first, version: 2, secrets: [{ id: 'new', text: 'A new secret' }], scenes: [...first.scenes, { ...scene, name: 'The lift', people: ['mira', 'dace'] }] }

  const now = caughtUp(changed, grown)
  const kept = partsToKeep(now)
  expect(kept.people).toEqual([])
  expect(kept.scenes.map(({ name }) => name)).toEqual(['The Thursday group', 'My name', 'Dr. Venn asks for help', 'The lift'])
  expect(kept.scenes[3]?.people).toEqual(['dace'])
  expect(newsOf(now)).toEqual(['The lift', '1 secret'])
  expect(now.version).toBe(2)
  expect(caughtUp(now, grown)).toBe(now)
})

test('what comes along is counted without the thing itself', () => {
  const card: SuggestionCard = { id: 'x', kind: 'PERSON', from: 'Claude', at: '', game: 'shadowrun-6e', title: 'Mira', campaignId: 'harmon', language: null, story: 'The Harmon Files', people: 1, secrets: 1, scenes: 0, changes: 0, about: [] }
  expect(bringsOf(card)).toBe('brings 1 secret')
  expect(bringsOf({ ...card, secrets: 0 })).toBe('')
  expect(bringsOf({ ...card, kind: 'STORY', people: 5, secrets: 1, scenes: 3 })).toBe('brings 5 people, 1 secret and 3 scenes')
  expect(bringsOf({ ...card, kind: 'CHANGES', changes: 1, about: ['Ann'] })).toBe('to Ann')
  expect(bringsOf({ ...card, kind: 'CHANGES', changes: 9, about: ['the story itself', 'Ann', 'Friday', 'The pier'] })).toBe('to the story itself, Ann, Friday and The pier')
  expect(bringsOf({ ...card, kind: 'CHANGES', changes: 9, about: ['the story itself', 'Ann', 'Friday', 'The pier', 'The van'] })).toBe('to the story itself, Ann, Friday and 2\u00a0more')
})

test('rewording a scene forgets nobody who was left out', () => {
  const first = structuredClone(waitingScene())
  const [scene] = first.scenes
  if (!scene?.fight) throw new Error('Nobody fights')
  scene.fight.foes.push({ personId: 'mira', name: 'Mira', x: 1, y: 1 })
  const reading = leftOut(leftOut(opened(first), 'people', 'mira'), 'secrets', 'boat')
  const shown = scenesOf(reading)[0]?.scene
  if (!shown?.fight) throw new Error('Nothing is shown')
  const endings = shown.fight.endings.map((ending) => ({ ...ending, text: 'My ending' }))

  expect(shown.people).toEqual(['tolliver'])
  expect(reworded(scene, { ...shown, name: 'Mine', moments: ['My moment'], fight: { ...shown.fight, begin: 'My beginning', twist: 'My twist', endings } })).toEqual({
    ...scene, name: 'Mine', moments: ['My moment'], fight: { ...scene.fight, begin: 'My beginning', twist: 'My twist', endings },
  })
})
