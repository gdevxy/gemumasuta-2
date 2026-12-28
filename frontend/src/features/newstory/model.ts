import type { Answer, Question } from '@/api/assistant'
import type { GameKey, Id, Language, Mood, NewCampaign, NewSession, Outline, PersonDraft, SceneDraft } from '@/api/contract'
import { sceneWithoutPerson, sceneWithoutSecret } from '@/writing/scenes'

export interface StoryPlan {
  game: GameKey | null
  idea: string
  /** null is the GM's usual one, until they choose another or something is written. */
  language: Language | null
  /** What the questions were asked in, null when nobody noted it. */
  askedIn: Language | null
  questions: Question[]
  /** One per question, empty until it is answered. */
  answers: string[]
  outline: Outline | null
  /** Set once the people and secrets are stored, so that trying again never stores them twice. */
  campaignId: Id | null
}

export const EMPTY_PLAN: StoryPlan = { game: null, idea: '', language: null, askedIn: null, questions: [], answers: [], outline: null, campaignId: null }

const STORAGE_KEY = 'gemumasuta-new-story'

export function loadPlan(): StoryPlan {
  try {
    return { ...EMPTY_PLAN, ...(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<StoryPlan>) }
  } catch {
    return EMPTY_PLAN
  }
}

/** Survives a reload or a closed tab. Without storage the plan lives as long as the page. */
export function storePlan(plan: StoryPlan) {
  try {
    if (plan === EMPTY_PLAN) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
  } catch {
    return
  }
}

export const answersOf = ({ questions, answers }: StoryPlan): Answer[] =>
  questions.map(({ question }, index) => ({ question, answer: answers[index] ?? '' }))

export const firstOpenQuestion = ({ questions, answers }: StoryPlan): number => {
  const index = questions.findIndex((_, at) => !answers[at])
  return index < 0 ? questions.length : index
}

const blankSession = (scenes: SceneDraft[]): NewSession => ({ title: '', recap: '', opening: '', timeline: [], scenes })

export const blankScene = (mood: Mood): SceneDraft => ({
  name: '',
  place: '',
  mood,
  atmosphere: null,
  readAloud: [''],
  lookCloser: [],
  notes: [],
  people: [],
  secrets: [],
  moments: [],
  fight: null,
})

export const blankPerson = (): PersonDraft & { id: Id } => ({
  id: crypto.randomUUID(),
  name: '',
  role: '',
  group: false,
  wants: '',
  fears: '',
  look: '',
  voice: '',
  hello: '',
  ask: [],
  push: [],
  never: '',
  sheet: {},
  skills: [],
  attacks: [],
  gear: '',
})

export const outlineByHand = (idea: string, mood: Mood): Outline => ({
  title: '',
  premise: idea,
  tone: '',
  secrets: [],
  people: [],
  session: blankSession([blankScene(mood)]),
})

const mapScenes = (outline: Outline, change: (scene: SceneDraft) => SceneDraft): Outline => ({
  ...outline,
  session: { ...outline.session, scenes: outline.session.scenes.map(change) },
})

/** Also takes the person out of every scene and fight. */
export const withoutPerson = (outline: Outline, id: Id): Outline =>
  mapScenes({ ...outline, people: outline.people.filter((person) => person.id !== id) }, (scene) => sceneWithoutPerson(scene, id))

export const withoutSecret = (outline: Outline, id: Id): Outline =>
  mapScenes({ ...outline, secrets: outline.secrets.filter((secret) => secret.id !== id) }, (scene) => sceneWithoutSecret(scene, id))

const writtenSecrets = ({ secrets }: Outline) => secrets.filter(({ text }) => text.trim())
const writtenPeople = ({ people }: Outline) => people.filter(({ name, role }) => name.trim() || role.trim())

export function campaignOf(game: GameKey, language: Language, outline: Outline): NewCampaign {
  const { title, premise, tone } = outline
  return {
    game,
    title: title.trim() || 'Untitled story',
    premise,
    tone,
    language,
    players: [],
    people: writtenPeople(outline),
    secrets: writtenSecrets(outline),
  }
}

export function sessionOf(outline: Outline): NewSession {
  const { session } = outline
  const isIn = (items: { id: Id }[]) => (id: Id) => items.some((item) => item.id === id)
  return {
    ...session,
    title: session.title.trim() || 'Session one',
    scenes: session.scenes.map((scene) => ({
      ...scene,
      name: scene.name.trim() || 'Untitled scene',
      people: scene.people.filter(isIn(writtenPeople(outline))),
      secrets: scene.secrets.filter(isIn(writtenSecrets(outline))),
    })),
  }
}
