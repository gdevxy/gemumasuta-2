import { useState } from 'react'
import { useCueDraft } from '@/api/assistant'
import type { Cue, CueDraft, Id, Scene } from '@/api/contract'
import { MOMENT_TITLE, momentCue, nextMoment } from './evening'
import type { EveningActions } from './useEveningActions'

export interface LooseWords { key: number; sceneId: Id; cue: CueDraft; storing: boolean }

/** Words on screen that the server does not have yet: moments nobody has read out, and answers still being stored. */
export const useWords = (sessionId: Id, actions: EveningActions) => {
  const draft = useCueDraft()
  const [typed, setTyped] = useState('')
  const [loose, setLoose] = useState<LooseWords[]>([])
  const [usedMoments, setUsedMoments] = useState<string[]>([])

  const drop = (key: number) => setLoose((all) => all.filter((words) => words.key !== key))
  const show = (sceneId: Id, cue: CueDraft) => {
    const words = { key: Date.now() + Math.random(), sceneId, cue, storing: false }
    setLoose((all) => [words, ...all])
    return words
  }
  const setStoring = (key: number, storing: boolean) =>
    setLoose((all) => all.map((words) => (words.key === key ? { ...words, storing } : words)))
  const storeBy = async (key: number, store: () => Promise<unknown>) => {
    setStoring(key, true)
    if (await store()) drop(key)
    else setStoring(key, false)
  }

  const ask = async (sceneId: Id, prompt: string) => {
    const answer = await draft.ask({ sessionId, sceneId, prompt })
    if (!answer) return
    setTyped((text) => (text.trim() === prompt ? '' : text))
    const words = show(sceneId, { ...answer, prompt })
    await storeBy(words.key, () => actions.store(sceneId, words.cue))
  }

  const takeAMoment = (scene: Scene) => {
    const read = nextMoment(scene.moments, usedMoments)
    if (!read) return
    setUsedMoments((used) => [...used, read])
    setLoose((all) => all.filter(({ cue }) => cue.prompt !== MOMENT_TITLE))
    show(scene.id, momentCue(read))
  }

  const keep = ({ key, sceneId, cue }: LooseWords) => storeBy(key, () => actions.storeAndKeep(sceneId, cue))

  /** Leaves out what the evening already shows. */
  const looseIn = (sceneId: Id, cues: Cue[]) => loose.filter(({ sceneId: at, storing, cue }) =>
    at === sceneId && !(storing && cues.some(({ read }) => read === cue.read)))

  return { draft, typed, setTyped, looseIn, ask, takeAMoment, keep, drop }
}
