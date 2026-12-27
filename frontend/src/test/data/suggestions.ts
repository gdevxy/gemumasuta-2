import type { Id, Person, PersonDraft, Scene, SceneDraft, Suggestion } from '../../api/contract'
import { perfectDay, smileQuota } from './paranoia'
import { berthNine, theNinthFloor, tolliversFlat } from './shadowrun'

const asDraft = ({ portraitId, version, ...person }: Person): PersonDraft & { id: Id } => person
const asSketch = ({ id, pictureId, version, ...scene }: Scene): SceneDraft => scene

const NOTHING = { from: 'Claude', version: 1, campaignId: null, sessionId: null, language: null, incomplete: false, story: null, people: [], secrets: [], session: null, scenes: [] }

const HOUR = 3_600_000
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString()

export const miraVoss: PersonDraft & { id: Id } = {
  id: 'mira',
  name: 'Mira Voss',
  role: 'Smuggler',
  group: false,
  wants: 'One last crossing, and then a house with a door that locks',
  fears: 'Her own brother, who runs the harbour patrol',
  look: 'Fifty, sunburnt, with an oilskin coat that has been mended by somebody who loved her.',
  voice: 'Low and unhurried. She never raises it, not even over an engine.',
  hello: 'You are early. That is either good manners or bad news.',
  ask: [{ topic: 'The boat', say: 'She leaks, she smells, and she has never once been caught.', how: 'Pats the hull like a dog.' }],
  push: [{ topic: 'They threaten her', say: 'Then swim.', how: 'She goes back to her tea.' }],
  never: 'That she was paid to bring Koh in, nine years ago.',
  sheet: { metatype: 'Human', body: '3', agility: '4', reaction: '5', strength: '2', willpower: '4', logic: '3', intuition: '5', charisma: '4', armor: '2', initiativeDice: '1' },
  skills: [{ name: 'Piloting', level: '6, boats 8' }],
  attacks: [{ name: 'Flare pistol', effect: '3P, sets things on fire' }],
  gear: 'Tide tables, a thermos, a key to nothing',
}

/** One of each kind, as an assistant sends them. */
export const waitingStory = (): Suggestion => ({
  ...NOTHING,
  id: 'waiting-story',
  kind: 'STORY',
  at: hoursAgo(0),
  game: 'paranoia-perfect',
  story: { title: 'The Quiet Shift', premise: smileQuota.campaign.premise, tone: smileQuota.campaign.tone },
  people: smileQuota.people.map(asDraft),
  secrets: smileQuota.secrets,
  session: { title: perfectDay.title, recap: '', opening: perfectDay.opening, timeline: perfectDay.timeline },
  scenes: perfectDay.scenes.map(asSketch),
})

export const waitingSession = (): Suggestion => {
  const { scenes, ...session } = theNinthFloor
  return {
    ...NOTHING,
    id: 'waiting-session',
    kind: 'SESSION',
    at: hoursAgo(24),
    game: 'shadowrun-6e',
    campaignId: 'harmon',
    people: [miraVoss],
    session: { ...session, timeline: [{ at: '19:00', what: 'The circle sits down' }, { at: '21:30', what: 'Somebody locks the hall' }] },
    scenes: scenes.map((scene, index) => (index === 0 ? { ...scene, people: ['mira', 'dace'] } : scene)),
  }
}

export const waitingScene = (): Suggestion => ({
  ...NOTHING,
  id: 'waiting-scene',
  kind: 'SCENE',
  at: hoursAgo(0),
  game: 'shadowrun-6e',
  campaignId: 'harmon',
  sessionId: 'berth-nine',
  people: [miraVoss],
  secrets: [{ id: 'boat', text: 'The boat is already sold' }],
  scenes: [{
    ...tolliversFlat,
    name: 'The slipway',
    place: 'Below the container yard',
    mood: 'INDUSTRIAL',
    notes: [{ what: 'The tide', text: 'It turns at four. After that the slipway is under water.' }],
    people: ['mira', 'tolliver'],
    secrets: ['boat', 'secret-1'],
    fight: berthNine.scenes[2]?.fight ?? null,
  }],
})

export const waitingPerson = (): Suggestion => ({
  ...NOTHING,
  id: 'waiting-person',
  kind: 'PERSON',
  at: hoursAgo(0),
  game: 'shadowrun-6e',
  campaignId: 'harmon',
  people: [miraVoss],
  secrets: [{ id: 'boat', text: 'The boat is already sold' }],
})
