import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type RequestOptions } from './client'
import type { CueDraft, GameKey, Id, Language, Line, NewSession, Outline, PersonDraft, SceneDraft, Track } from './contract'
import { keys } from './keys'

export interface Question { question: string; suggestions: string[] }
export interface Answer { question: string; answer: string }
export interface Gap { question: string; why: string; suggestion: string }
export type MusicIdea = Omit<Track, 'id' | 'link'>
export interface Move { personId: Id | null; text: string }

export function useAssistant() {
  return useQuery({
    queryKey: keys.assistant,
    queryFn: ({ signal }) => api.get<{ available: boolean; leftToday: number }>('/assistant', { signal }),
  })
}

export interface Drafting<Input, Draft> {
  draft: Draft | null
  error: unknown
  /** When the running request was sent, or null when nothing is running. */
  startedAt: number | null
  /** Answers null when it was stopped or failed. */
  ask: (input: Input) => Promise<Draft | null>
  stop: () => void
  /** Forgets the draft and the error. */
  clear: () => void
}

interface DraftingState<Draft> { draft: Draft | null; error: unknown; startedAt: number | null }
const IDLE = { draft: null, error: null, startedAt: null }

/** One request at a time: asking again replaces the running one, and leaving the screen stops it. */
function useDrafting<Input, Draft>(send: (input: Input, options: RequestOptions) => Promise<Draft>): Drafting<Input, Draft> {
  const client = useQueryClient()
  const [state, setState] = useState<DraftingState<Draft>>(IDLE)
  const running = useRef<AbortController | null>(null)

  const abort = useCallback(() => {
    running.current?.abort()
    running.current = null
  }, [])
  useEffect(() => abort, [abort])

  const ask = async (input: Input) => {
    abort()
    const controller = new AbortController()
    running.current = controller
    setState((current) => ({ ...current, error: null, startedAt: Date.now() }))
    try {
      const draft = await send(input, { signal: controller.signal })
      if (running.current !== controller) return null
      setState({ draft, error: null, startedAt: null })
      return draft
    } catch (error) {
      if (running.current === controller) setState((current) => ({ ...current, error, startedAt: null }))
      return null
    } finally {
      if (running.current === controller) running.current = null
      void client.invalidateQueries({ queryKey: keys.assistant })
    }
  }

  const stop = useCallback(() => {
    abort()
    setState((current) => ({ ...current, startedAt: null }))
  }, [abort])

  const clear = useCallback(() => {
    abort()
    setState(IDLE)
  }, [abort])

  return { ...state, ask, stop, clear }
}

const drafting =
  <Input, Draft>(name: string) =>
  (input: Input, options: RequestOptions) =>
    api.post<Draft>(`/assistant/${name}`, input, options)

const askQuestions = drafting<{ game: GameKey; idea: string; language: Language }, { questions: Question[] }>('questions')
const askOutline = drafting<{ game: GameKey; idea: string; answers: Answer[]; language: Language }, Outline>('outline')
const askPerson = drafting<{ campaignId: Id; brief: string }, PersonDraft>('person')
const askScene = drafting<{ sessionId: Id; brief: string }, SceneDraft>('scene')
const askCue = drafting<{ sessionId: Id; sceneId: Id; prompt: string }, CueDraft>('cue')
const askReply = drafting<{ sessionId: Id; sceneId: Id; personId: Id; said: string }, Line>('reply')
const askMusic = drafting<{ sessionId: Id; sceneId: Id | null; wish: string }, { tracks: MusicIdea[] }>('music')
const askGaps = drafting<{ sessionId: Id }, { gaps: Gap[] }>('gaps')
const askAftermath = drafting<{ sessionId: Id; told: string }, { moves: Move[] }>('aftermath')
const askNextSession = drafting<{ sessionId: Id; moves: string[] }, NewSession>('next-session')

export const useQuestions = () => useDrafting(askQuestions)
export const useOutline = () => useDrafting(askOutline)
export const usePersonDraft = () => useDrafting(askPerson)
export const useSceneDraft = () => useDrafting(askScene)
export const useCueDraft = () => useDrafting(askCue)
export const useReply = () => useDrafting(askReply)
export const useMusicIdeas = () => useDrafting(askMusic)
export const useGaps = () => useDrafting(askGaps)
export const useAftermath = () => useDrafting(askAftermath)
export const useNextSession = () => useDrafting(askNextSession)
