import type { Cue, CueDraft, Evening, Find, Id, Scene, Secret } from '@/api/contract'

const WORDS_PER_MINUTE = 125

/** In half minutes, because a GM reads aloud slowly. */
export const minutesToRead = (paragraphs: string[]) => {
  const words = paragraphs.join(' ').split(/\s+/).filter(Boolean).length
  return Math.max(0.5, Math.round((words / WORDS_PER_MINUTE) * 2) / 2)
}

export const readInScene = (evening: Evening, scene: Scene) =>
  Math.min(evening.readUpTo[scene.id] ?? 0, scene.readAloud.length)

export interface Learnable { secret: Secret; here: boolean; learned: boolean; lastChance: boolean }

/** Secrets that can come out in this scene come first. The order stays the same when one is learned. */
export const learnables = (secrets: Secret[], scenes: Scene[], evening: Evening, scene: Scene): Learnable[] => {
  const comesOutLater = (secretId: Id) =>
    scenes.some(({ id, secrets: revealed }) => id !== scene.id && !evening.visited.includes(id) && revealed.includes(secretId))
  const all = secrets.map((secret) => {
    const here = scene.secrets.includes(secret.id)
    const learned = evening.learned.includes(secret.id)
    return { secret, here, learned, lastChance: here && !learned && !comesOutLater(secret.id) }
  })
  return [...all.filter(({ here }) => here), ...all.filter(({ here }) => !here)]
}

const MOMENT_TITLE = 'While you think'

export const titleOf = ({ prompt }: CueDraft) => prompt || MOMENT_TITLE

/** Nobody asked for a moment, so it has no prompt. */
export const momentCue = (text: string): CueDraft => ({ prompt: '', read: text, lines: [], note: '' })

/** Moments that were already read in this scene come back only when there is no other. */
export const nextMoment = (moments: string[], used: string[]): string | undefined => {
  const fewest = Math.min(...moments.map((moment) => used.filter((text) => text === moment).length))
  return moments.find((moment) => used.filter((text) => text === moment).length === fewest)
}

/* What an evening will most likely look like once the server has answered. */
export const enteringScene = (sceneId: Id) => (evening: Evening): Evening => ({
  ...evening, currentSceneId: sceneId, visited: [...new Set([...evening.visited, sceneId])],
})

export const readingUpTo = (sceneId: Id, upTo: number) => (evening: Evening): Evening => ({
  ...evening, readUpTo: { ...evening.readUpTo, [sceneId]: upTo },
})

export const atHour = (hour: number) => (evening: Evening): Evening => ({ ...evening, hour })

export const learning = (secretId: Id, learned: boolean) => (evening: Evening): Evening => ({
  ...evening,
  learned: [...evening.learned.filter((id) => id !== secretId), ...(learned ? [secretId] : [])],
})

export const keepingCue = (cueId: Id) => (evening: Evening): Evening => ({
  ...evening, cues: evening.cues.map((cue) => (cue.id === cueId ? { ...cue, kept: true } : cue)),
})

export const keepingFind = (cueId: Id, findId: Id) => (evening: Evening): Evening => ({
  ...evening,
  cues: evening.cues.map((cue) => (cue.id === cueId ? { ...cue, finds: cue.finds?.map((find) => (find.id === findId ? { ...find, kept: true } : find)) } : cue)),
})

/** What is still there to be taken. */
export const leftIn = ({ finds = [] }: Pick<CueDraft, 'finds'>): Find[] => finds.filter(({ kept }) => !kept)

/** Who was lying there when a fight ended. */
export interface AfterFight { sceneId: Id; lying: string[] }

export const searchFor = (names: string[]) => {
  const others = names.slice(0, -1)
  return `What do they find on ${[...(others.length > 0 ? [others.join(', ')] : []), ...names.slice(-1)].join(' and ')}?`
}

/** Asked again in the same words, there is only one answer to what somebody carries. */
export const answeredBefore = (cues: Cue[], sceneId: Id, prompt: string) => cues.findLast((cue) => cue.sceneId === sceneId && cue.prompt === prompt)

export const withoutCue = (cueId: Id) => (evening: Evening): Evening => ({
  ...evening, cues: evening.cues.filter(({ id }) => id !== cueId),
})
