import { useCallback, useMemo, useState } from 'react'
import { explain } from '@/api/client'
import { useToast } from '@/ui'

type Change<State> = (state: State) => State
interface Pending<State> { change: Change<State> }

/**
 * Shows changes before the server has answered. Until then each one is applied on top of the last known state,
 * so a refused change disappears by itself and leaves the others alone.
 */
export const useAtOnce = <State>(known: State) => {
  const toast = useToast()
  const [pending, setPending] = useState<Pending<State>[]>([])
  const state = useMemo(() => pending.reduce((current, { change }) => change(current), known), [pending, known])

  /** Answers null when the server refused, which the GM has then been told. */
  const send = useCallback(async <Answer,>(request: () => Promise<Answer>, change: Change<State> = (same) => same): Promise<Answer | null> => {
    const entry = { change }
    setPending((others) => [...others, entry])
    try {
      return await request()
    } catch (error) {
      toast(`Not saved. ${explain(error)}`)
      return null
    } finally {
      setPending((others) => others.filter((other) => other !== entry))
    }
  }, [toast])

  return { state, send, busy: pending.length > 0 }
}
