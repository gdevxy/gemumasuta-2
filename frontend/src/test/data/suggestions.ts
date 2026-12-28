import type { Change, Id, Person, PersonDraft, Scene, SceneDraft, Session, Suggestion, World } from '../../api/contract'
import { perfectDay, smileQuota } from './paranoia'
import { berthNine, harmonFiles, theNinthFloor, tolliversFlat } from './shadowrun'

const asDraft = ({ portraitId, version, ...person }: Person): PersonDraft & { id: Id } => person
const asSketch = ({ id, pictureId, version, ...scene }: Scene): SceneDraft => scene

const NOTHING = { from: 'Claude', version: 1, campaignId: null, sessionId: null, language: null, incomplete: false, story: null, people: [], secrets: [], session: null, scenes: [], changed: [], seen: 0 }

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

const change = (id: Id, patch: Pick<Change, 'field' | 'now' | 'after'> & Partial<Change>): Change => ({ id, row: null, state: 'FITS', reason: '', ...patch })
const reworded = (text: string, now: string, instead: string) => {
  if (!text.includes(now)) throw new Error(`"${now}" is not written there`)
  return { now: [[text]], after: [[text.replace(now, instead)]] }
}

/** A whole review of one story, as an assistant sends it. */
export const waitingChanges = (): Suggestion => {
  const { campaign, people, secrets } = harmonFiles
  const [booth, docks] = berthNine.scenes
  const ines = people.find(({ id }) => id === 'ines')
  const [secret] = secrets
  if (!booth || !docks || !ines || !secret) throw new Error('Nothing to change')
  const [first = '', , third = ''] = booth.readAloud
  const truck = { at: '04:00', what: 'The truck leaves Berth Nine' }
  return {
    ...NOTHING,
    id: 'waiting-changes',
    kind: 'CHANGES',
    at: hoursAgo(0),
    game: 'shadowrun-6e',
    campaignId: campaign.id,
    seen: 1,
    changed: [
      { subject: 'STORY', id: campaign.id, name: campaign.title, sessionId: null, changes: [
        change('tone', { field: 'TONE', ...reworded(campaign.tone, 'nobody is proud of it', 'nobody talks about it afterwards') }),
      ] },
      { subject: 'PERSON', id: ines.id, name: ines.name, sessionId: null, changes: [
        change('wants', { field: 'WANTS', now: [[ines.wants]], after: [['Her father home before morning, and nobody dead for it']], reason: 'It gives the players a reason to spare the driver.' }),
        change('charisma', { field: 'SHEET', now: [['charisma', '5']], after: [['charisma', '6']], reason: 'It gives the players a reason to spare the driver.' }),
      ] },
      { subject: 'SECRET', id: secret.id, name: secret.text, sessionId: null, changes: [
        change('secret', { field: 'SECRET', now: [[secret.text]], after: [[`${secret.text} Nobody has told Ines.`]] }),
      ] },
      { subject: 'SESSION', id: berthNine.id, name: berthNine.title, sessionId: null, changes: [
        change('timeline', { field: 'TIMELINE', row: { at: 3, of: 6 }, now: [[truck.at, truck.what]], after: [['03:45', truck.what]], reason: 'Row Fourteen is unplugged at half past three, so the truck cannot wait until four.' }),
      ] },
      { subject: 'SCENE', id: booth.id, name: booth.name, sessionId: berthNine.id, changes: [
        change('first', { field: 'READ_ALOUD', row: { at: 0, of: 5 }, ...reworded(first, 'the rain has been falling on Tacoma since Tuesday', 'it has rained on Tacoma since Tuesday') }),
        change('third', { field: 'READ_ALOUD', row: { at: 2, of: 5 }, ...reworded(third, 'a ring of water around it the size of a plate', 'a wide ring of water around it'), reason: 'The opening already ends on an image of water.' }),
        change('people', { field: 'SCENE_PEOPLE', now: booth.people.map((id) => [id]), after: [['ines'], ['tolliver']] }),
        change('closer', { field: 'LOOK_CLOSER', now: booth.lookCloser.map(({ what, text }) => [what, text]),
          after: [...booth.lookCloser.map(({ what, text }) => [what, text]), ['The credstick', 'It is warm. She has been holding it for an hour.']] }),
      ] },
      { subject: 'SCENE', id: docks.id, name: docks.name, sessionId: berthNine.id, changes: [
        change('mood', { field: 'MOOD', now: [[docks.mood]], after: [['STREET']] }),
        change('atmosphere', { field: 'ATMOSPHERE', now: [['NIGHT', 'SPRING', 'RAIN']], after: [['NIGHT', 'SPRING', 'FOG']], reason: 'Two foghorns sound in this scene.' }),
      ] },
    ],
  }
}

/** The same few corrections in any story, to see them with the face of each game. */
export const waitingChangesIn = ({ campaign, people }: World, { id: sessionId, scenes: [scene] }: Session): Suggestion => {
  const [person] = people
  if (!person || !scene) throw new Error('Nothing to change')
  const [paragraph = ''] = scene.readAloud
  const words = paragraph.split(' ')
  return {
    ...NOTHING,
    id: `waiting-changes-${campaign.id}`,
    kind: 'CHANGES',
    at: hoursAgo(0),
    game: campaign.game,
    campaignId: campaign.id,
    changed: [
      { subject: 'PERSON', id: person.id, name: person.name, sessionId: null, changes: [
        change('wants', { field: 'WANTS', now: [[person.wants]], after: [[`${person.wants}, and a quiet life afterwards`]], reason: 'It makes them easier to like.' }),
      ] },
      { subject: 'SCENE', id: scene.id, name: scene.name, sessionId, changes: [
        change('first', { field: 'READ_ALOUD', row: { at: 0, of: scene.readAloud.length }, now: [[paragraph]], after: [[[...words.slice(0, 3), 'really', ...words.slice(5)].join(' ')]] }),
        change('place', { field: 'PLACE', now: [[scene.place]], after: [['Somewhere else entirely']], state: 'CHANGED_SINCE' }),
        change('notes', { field: 'NOTES', now: [['A note', 'Gone']], after: [['A note', 'Changed']], state: 'GONE' }),
      ] },
    ],
  }
}
