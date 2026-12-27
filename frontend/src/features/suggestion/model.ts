import type { Id, Kept, SceneDraft, SuggestedParts, Suggestion, SuggestionCard } from '@/api/contract'
import { sceneWithoutPerson, sceneWithoutSecret } from '@/writing/scenes'
import { listed } from '@/writing/words'

/** Scenes have no id before they are kept. They are only ever added at the end, so their place stands for them. */
interface Chosen { people: Id[]; secrets: Id[]; scenes: number[] }

/** A suggestion as the GM has changed it, before anything of it is kept. */
export interface Reading {
  /** Everything that was suggested, with the GM's changes, including what they left out. */
  parts: SuggestedParts
  left: Chosen
  added: Chosen
  /** What it was when the GM first saw it, and what `parts` has caught up with. */
  openedAt: number
  version: number
}

const NOTHING: Chosen = { people: [], secrets: [], scenes: [] }

const partsOf = ({ story, people, secrets, session, scenes }: Suggestion): SuggestedParts => ({ story, people, secrets, session, scenes })

export const opened = (suggestion: Suggestion): Reading => ({
  parts: partsOf(suggestion),
  left: NOTHING,
  added: NOTHING,
  openedAt: suggestion.version,
  version: suggestion.version,
})

const unknownTo = <Item extends { id: Id }>(known: Item[], items: Item[]) => items.filter(({ id }) => !known.some((item) => item.id === id))

/** Takes over what was added since, and leaves everything the GM has already seen as they made it. */
export function caughtUp(reading: Reading, suggestion: Suggestion): Reading {
  if (suggestion.version <= reading.version) return reading
  const { parts, added } = reading
  const people = unknownTo(parts.people, suggestion.people)
  const secrets = unknownTo(parts.secrets, suggestion.secrets)
  const scenes = suggestion.scenes.slice(parts.scenes.length)
  return {
    ...reading,
    version: suggestion.version,
    parts: {
      story: parts.story ?? suggestion.story,
      session: parts.session ?? suggestion.session,
      people: [...parts.people, ...people],
      secrets: [...parts.secrets, ...secrets],
      scenes: [...parts.scenes, ...scenes],
    },
    added: {
      people: [...added.people, ...people.map(({ id }) => id)],
      secrets: [...added.secrets, ...secrets.map(({ id }) => id)],
      scenes: [...added.scenes, ...scenes.map((_, index) => parts.scenes.length + index)],
    },
  }
}

export const leftOut = <Kind extends keyof Chosen>(reading: Reading, kind: Kind, which: Chosen[Kind][number]): Reading => ({
  ...reading,
  left: { ...reading.left, [kind]: [...reading.left[kind], which] },
})

export const putBack = <Kind extends keyof Chosen>(reading: Reading, kind: Kind, which: Chosen[Kind][number]): Reading => ({
  ...reading,
  left: { ...reading.left, [kind]: reading.left[kind].filter((other) => other !== which) },
})

/** Also out of scenes and fights. */
export const withoutPerson = (parts: SuggestedParts, id: Id): SuggestedParts => ({
  ...parts,
  people: parts.people.filter((person) => person.id !== id),
  scenes: parts.scenes.map((scene) => sceneWithoutPerson(scene, id)),
})

/** Also out of scenes. */
export const withoutSecret = (parts: SuggestedParts, id: Id): SuggestedParts => ({
  ...parts,
  secrets: parts.secrets.filter((secret) => secret.id !== id),
  scenes: parts.scenes.map((scene) => sceneWithoutSecret(scene, id)),
})

const withoutLeftOut = ({ parts, left }: Reading) => left.secrets.reduce(withoutSecret, left.people.reduce(withoutPerson, parts))

/** The scenes that stay, each with its place among all of them. */
export const scenesOf = (reading: Reading): { scene: SceneDraft; place: number }[] =>
  withoutLeftOut(reading).scenes.map((scene, place) => ({ scene, place })).filter(({ place }) => !reading.left.scenes.includes(place))

export const partsToKeep = (reading: Reading): SuggestedParts => ({
  ...withoutLeftOut(reading),
  scenes: scenesOf(reading).map(({ scene }) => scene),
})

/** Takes over the words the GM changed in a scene as it is shown, which is without the people and secrets they left out. */
export const reworded = (scene: SceneDraft, { name, place, readAloud, lookCloser, moments, fight }: SceneDraft): SceneDraft => ({
  ...scene, name, place, readAloud, lookCloser, moments,
  fight: scene.fight && fight && { ...scene.fight, begin: fight.begin, twist: fight.twist, endings: fight.endings },
})

const counted = (count: number, one: string, many: string) => (count === 0 ? [] : [`${count} ${count === 1 ? one : many}`])

/** What was added since the GM opened it, in their words. */
export function newsOf(reading: Reading): string[] {
  const { people, secrets } = withoutLeftOut(reading)
  const { added } = reading
  return [
    ...scenesOf(reading).filter(({ place }) => added.scenes.includes(place)).map(({ scene }) => scene.name || 'a scene'),
    ...people.filter(({ id }) => added.people.includes(id)).map(({ name }) => name || 'somebody'),
    ...counted(secrets.filter(({ id }) => added.secrets.includes(id)).length, 'secret', 'secrets'),
  ]
}

const MENTIONED = 3

/** "Ann, The pier, a secret and 2 more" */
export const inShort = (names: string[]) =>
  listed(names.length > MENTIONED + 1 ? [...names.slice(0, MENTIONED), `${names.length - MENTIONED}\u00a0more`] : names)

/** Where to go once it is kept. */
export const addressOf = ({ campaignId, sessionId, sceneId, personId }: Kept) => {
  if (sessionId && sceneId) return `/sessions/${sessionId}/scenes/${sceneId}`
  if (personId) return `/campaigns/${campaignId}/people/${personId}`
  return sessionId ? `/sessions/${sessionId}` : `/campaigns/${campaignId}`
}

/** What comes along, without the person or the scene that the suggestion is about. For changes, what they are about. */
export function bringsOf({ kind, people, secrets, scenes, about }: SuggestionCard): string {
  if (kind === 'CHANGES') return `to ${inShort(about)}`
  const along = [
    ...counted(Math.max(0, kind === 'PERSON' ? people - 1 : people), 'person', 'people'),
    ...counted(secrets, 'secret', 'secrets'),
    ...counted(Math.max(0, kind === 'SCENE' ? scenes - 1 : scenes), 'scene', 'scenes'),
  ]
  return along.length > 0 ? `brings ${listed(along)}` : ''
}
