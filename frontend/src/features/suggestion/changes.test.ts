import type { Change } from '@/api/contract'
import { games } from '@/test/data/games'
import { harmonFiles } from '@/test/data/shadowrun'
import { waitingChanges } from '@/test/data/suggestions'
import { canKeep, changesOf, decided, entriesOf, groupsOf, isChosen, keepLabel, placeOf, UNDECIDED } from './changes'

const [shadowrun] = games
if (!shadowrun) throw new Error('No game')

const change = (patch: Partial<Change>): Change => ({ id: 'one', field: 'TONE', row: null, state: 'FITS', now: [['Old']], after: [['New']], reason: '', ...patch })

test('what fits is chosen until it is left out', () => {
  const fits = change({})
  expect(isChosen(UNDECIDED, fits)).toBe(true)
  const left = decided(UNDECIDED, fits, false)
  expect(isChosen(left, fits)).toBe(false)
  expect(isChosen(decided(left, fits, true), fits)).toBe(true)
})

test('what the game master wrote since is only replaced when they say so', () => {
  const edited = change({ state: 'CHANGED_SINCE' })
  expect(isChosen(UNDECIDED, edited)).toBe(false)
  const taken = decided(UNDECIDED, edited, true)
  expect(isChosen(taken, edited)).toBe(true)
  expect(isChosen(decided(taken, edited, false), edited)).toBe(false)
})

test('what is gone or already so is never kept', () => {
  for (const state of ['GONE', 'ALREADY_SO'] as const) {
    expect(canKeep(change({ state }))).toBe(false)
    expect(isChosen({ left: [], taken: ['one'] }, change({ state }))).toBe(false)
  }
})

test('the button says how much is kept', () => {
  expect(keepLabel(12, 12)).toBe('Keep all changes')
  expect(keepLabel(9, 12)).toBe('Keep 9 of 12 changes')
  expect(keepLabel(1, 1)).toBe('Keep this change')
  expect(keepLabel(0, 12)).toBe('Nothing to keep')
})

test('secrets are one group and everything else stays apart', () => {
  const thing = { id: 'x', name: '', sessionId: null, changes: [change({})] }
  const groups = groupsOf([{ ...thing, subject: 'PERSON' }, { ...thing, subject: 'SECRET' }, { ...thing, subject: 'SECRET' }, { ...thing, subject: 'SCENE' }, { ...thing, subject: 'SCENE' }])
  expect(groups.map(({ subject, changes }) => [subject, changes.length])).toEqual([['PERSON', 1], ['SECRET', 2], ['SCENE', 1], ['SCENE', 1]])
})

test('a change says where it is in the words of the story pages', () => {
  const places = changesOf(waitingChanges().changed).map((one) => placeOf(one, shadowrun))
  expect(places).toEqual(['How the story should feel', 'Wants', 'Charisma', 'Secret', 'If they do nothing, event 4', 'Read aloud, paragraph 1', 'Read aloud, paragraph 3',
    "Who's here", 'If they look closer', 'What it looks like', 'Season, time of day and weather'])
  expect(placeOf(change({ field: 'READ_ALOUD', row: { at: 0, of: 1 } }), shadowrun)).toBe('Read aloud')
})

test('ids, moods, atmospheres and groups are shown in words', () => {
  expect(entriesOf(change({ field: 'SCENE_PEOPLE', now: [['ines'], ['switchback']], after: [['ines'], ['tolliver'], ['nobody']] }), harmonFiles)).toEqual([
    { kind: 'same', row: ['Ines Marrow'] }, { kind: 'gone', row: ['Switchback'] }, { kind: 'new', row: [expect.stringContaining('Tolliver')] }, { kind: 'new', row: ['Removed since'] },
  ])
  expect(entriesOf(change({ field: 'MOOD', now: [['INTERIOR']], after: [['OPEN_ROAD']] }), harmonFiles)).toEqual([{ kind: 'changed', now: ['Indoors'], after: ['Open road'] }])
  expect(entriesOf(change({ field: 'ATMOSPHERE', now: [['NIGHT', 'WINTER', 'CLEAR']], after: [['NIGHT', 'WINTER', 'SNOW']] }), harmonFiles))
    .toEqual([{ kind: 'changed', now: ['Winter, night, clear'], after: ['Winter, night, snow'] }])
  expect(entriesOf(change({ field: 'ATMOSPHERE', now: [], after: [['DAY', 'SUMMER', 'RAIN']] }), harmonFiles)).toEqual([{ kind: 'new', row: ['Summer, day, rain'] }])
  expect(entriesOf(change({ field: 'ATMOSPHERE', now: [['NIGHT', '', '']], after: [['DAY', '', 'RAIN']] }), harmonFiles)).toEqual([{ kind: 'changed', now: ['Night'], after: ['Day, rain'] }])
  expect(entriesOf(change({ field: 'GROUP', now: [['false']], after: [['true']] }), harmonFiles)).toEqual([{ kind: 'changed', now: ['One person'], after: ['A group'] }])
  expect(entriesOf(change({ field: 'SHEET', now: [], after: [['body', '5']] }), harmonFiles)).toEqual([{ kind: 'changed', now: [''], after: ['5'] }])
})
