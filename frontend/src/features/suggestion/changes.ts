import type { Atmosphere, Change, ChangedThing, ChangeField, Game, Id, Mood, World } from '@/api/contract'
import { atmosphereInWords, MOODS } from '@/writing/words'
import { compareEntries, type Entry } from './compare'

/** What the GM decided about single changes. All others are kept when they still fit. */
export interface Choices { left: Id[]; taken: Id[] }

export const UNDECIDED: Choices = { left: [], taken: [] }

export const changesOf = (things: ChangedThing[]) => things.flatMap(({ changes }) => changes)

export const canKeep = ({ state }: Change) => state === 'FITS' || state === 'CHANGED_SINCE'

/** What the GM wrote themselves is only replaced when they say so. */
export const isChosen = ({ left, taken }: Choices, { id, state }: Change) =>
  state === 'FITS' ? !left.includes(id) : state === 'CHANGED_SINCE' && taken.includes(id)

export function decided({ left, taken }: Choices, { id, state }: Change, chosen: boolean): Choices {
  const others = (ids: Id[]) => ids.filter((other) => other !== id)
  if (state === 'FITS') return { left: chosen ? others(left) : [...others(left), id], taken }
  return { left, taken: chosen ? [...others(taken), id] : others(taken) }
}

/** What the big button says. */
export function keepLabel(chosen: number, possible: number) {
  if (chosen === 0) return 'Nothing to keep'
  if (chosen < possible) return `Keep ${chosen} of ${possible} changes`
  return possible === 1 ? 'Keep this change' : 'Keep all changes'
}

export const changesIn = (count: number) => (count === 1 ? '1 change' : `${count} changes`)

/** Secrets that follow each other are read as one list. */
export const groupsOf = (things: ChangedThing[]) => things.reduce<ChangedThing[]>((groups, thing) => {
  const last = groups.at(-1)
  if (thing.subject !== 'SECRET' || last?.subject !== 'SECRET') return [...groups, thing]
  return [...groups.slice(0, -1), { ...last, changes: [...last.changes, ...thing.changes] }]
}, [])

type Named = { one: string; entry?: string }

/** The words that stand above the same text where the GM writes it. */
const PLACES: Record<Exclude<ChangeField, 'SHEET'>, Named> = {
  STORY_TITLE: { one: 'Title of the story' },
  PREMISE: { one: 'What the story is about' },
  TONE: { one: 'How the story should feel' },
  NAME: { one: 'Name' },
  ROLE: { one: 'Role' },
  GROUP: { one: 'One or many' },
  HELLO: { one: 'The first thing they say' },
  LOOK: { one: 'What they look like' },
  VOICE: { one: 'How they sound' },
  WANTS: { one: 'Wants' },
  FEARS: { one: 'Fears' },
  NEVER: { one: 'Never says' },
  ASK: { one: 'If they ask about', entry: 'answer' },
  PUSH: { one: 'When it gets serious', entry: 'answer' },
  SKILLS: { one: 'Skills', entry: 'skill' },
  ATTACKS: { one: 'Attacks', entry: 'attack' },
  GEAR: { one: 'Carries' },
  SECRET: { one: 'Secret' },
  SESSION_TITLE: { one: 'Title of the session' },
  RECAP: { one: 'Last time' },
  OPENING: { one: 'How the session opens' },
  TIMELINE: { one: 'If they do nothing', entry: 'event' },
  SCENE_NAME: { one: 'Name of the scene' },
  PLACE: { one: 'Where it is' },
  MOOD: { one: 'What it looks like' },
  ATMOSPHERE: { one: 'Season, time of day and weather' },
  READ_ALOUD: { one: 'Read aloud', entry: 'paragraph' },
  SCENE_PEOPLE: { one: "Who's here" },
  LOOK_CLOSER: { one: 'If they look closer', entry: 'detail' },
  NOTES: { one: 'Your notes', entry: 'note' },
  MOMENTS: { one: 'To buy yourself time', entry: 'moment' },
  SCENE_SECRETS: { one: 'What can come out' },
  FIGHT_NAME: { one: 'Name of the fight' },
  FIGHT_BEGIN: { one: 'As the fight starts' },
  FIGHT_PLAN: { one: 'How they fight' },
  FIGHT_TWIST: { one: 'The twist in the fight' },
  FIGHT_ENDINGS: { one: 'How the fight ends', entry: 'ending' },
}

/** "Read aloud, paragraph 2" */
export function placeOf({ field, row, now, after }: Change, { sheet }: Game) {
  if (field === 'SHEET') {
    const key = (now[0] ?? after[0])?.[0]
    return sheet.flatMap(({ fields }) => fields).find((one) => one.key === key)?.label ?? 'Sheet'
  }
  const { one, entry } = PLACES[field]
  return row && entry && row.of > 1 ? `${one}, ${entry} ${row.at + 1}` : one
}

const IN_WORDS: Partial<Record<ChangeField, (row: string[]) => string>> = {
  MOOD: ([mood]) => MOODS[mood as Mood],
  ATMOSPHERE: ([time, season, weather]) => atmosphereInWords({ time, season: season || null, weather: weather || null } as Atmosphere),
  GROUP: ([group]) => (group === 'true' ? 'A group' : 'One person'),
}

/** What goes, what comes and what stays, with names in place of ids. */
export function entriesOf({ field, now, after }: Change, { people, secrets }: World): Entry[] {
  if (field === 'SCENE_PEOPLE' || field === 'SCENE_SECRETS') {
    const names = new Map(field === 'SCENE_PEOPLE' ? people.map(({ id, name }) => [id, name || 'Somebody']) : secrets.map(({ id, text }) => [id, text]))
    const before = now.flat()
    const then = after.flat()
    const row = (id: Id) => [names.get(id) ?? 'Removed since']
    return [
      ...before.map((id): Entry => ({ kind: then.includes(id) ? 'same' : 'gone', row: row(id) })),
      ...then.filter((id) => !before.includes(id)).map((id): Entry => ({ kind: 'new', row: row(id) })),
    ]
  }
  if (field === 'SHEET') return compareEntries([[now[0]?.[1] ?? '']], [[after[0]?.[1] ?? '']])
  const inWords = IN_WORDS[field]
  const said = (rows: string[][]) => (inWords ? rows.map((row) => [inWords(row)]) : rows)
  return compareEntries(said(now), said(after))
}
