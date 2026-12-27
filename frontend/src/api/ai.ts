import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from './client'
import type { AiProvider, AiSources } from './contract'
import { keys } from './keys'

export type Choice = Pick<AiSources, 'painting' | 'writing'>

export function useAiSources() {
  return useQuery({ queryKey: keys.ai, queryFn: ({ signal }) => api.get<AiSources>('/ai', { signal }) })
}

async function store(client: QueryClient, sources: AiSources) {
  await client.cancelQueries({ queryKey: keys.ai })
  client.setQueryData(keys.ai, sources)
  void client.invalidateQueries({ queryKey: keys.assistant })
}

const IDLE = { trying: false, error: null as unknown }

/** Not a mutation, because the query cache would remember the key it was given. */
export function useKeepKey(provider: AiProvider) {
  const client = useQueryClient()
  const [state, setState] = useState(IDLE)
  /** Answers whether the key was kept. */
  const keep = async (key: string) => {
    setState({ trying: true, error: null })
    try {
      await store(client, await api.put<AiSources>(`/ai/keys/${provider}`, { key }))
      setState(IDLE)
      return true
    } catch (error) {
      setState({ trying: false, error })
      void client.invalidateQueries({ queryKey: keys.ai })
      return false
    }
  }
  return { ...state, keep, clear: () => setState(IDLE) }
}

export function useRemoveKey() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (provider: AiProvider) => api.delete<AiSources>(`/ai/keys/${provider}`),
    onSuccess: (sources) => store(client, sources),
  })
}

/** Shown at once, and put back when it could not be saved. */
export function useChooseSources() {
  const client = useQueryClient()
  return useMutation({
    scope: { id: 'sources' },
    mutationFn: (choice: Choice) => api.put<AiSources>('/ai/choice', choice),
    onMutate: async (choice) => {
      await client.cancelQueries({ queryKey: keys.ai })
      const before = client.getQueryData<AiSources>(keys.ai)
      if (before) client.setQueryData<AiSources>(keys.ai, { ...before, ...choice })
      return before
    },
    onSuccess: (sources) => store(client, sources),
    onError: (_, __, before) => client.setQueryData(keys.ai, before),
  })
}
