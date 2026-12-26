import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, hasStatus, noneWhenUnknown } from './client'
import type { Id, Kept, SuggestedParts, Suggestion, SuggestionCard } from './contract'
import { keys } from './keys'

/** Assistants write in another window, so what waits is asked again whenever the GM comes back to this one. */
const ALWAYS_ASK = { staleTime: 0 }

export function useSuggestions() {
  return useQuery({
    ...ALWAYS_ASK,
    queryKey: keys.suggestions,
    queryFn: ({ signal }) => api.get<SuggestionCard[]>('/suggestions', { signal }).catch(noneWhenUnknown),
  })
}

export function useSuggestion(id: Id) {
  return useQuery({
    ...ALWAYS_ASK,
    queryKey: keys.suggestion(id),
    queryFn: ({ signal }) => api.get<Suggestion>(`/suggestions/${id}`, { signal }),
  })
}

/** Reads the suggestion again when it turned out to be a different one, or gone. */
export function useKeepSuggestion(id: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (sent: SuggestedParts & { version: number }) => api.post<Kept>(`/suggestions/${id}/keep`, sent),
    onSuccess: async ({ campaignId, sessionId }) => {
      client.setQueryData<SuggestionCard[]>(keys.suggestions, (cards) => cards?.filter((card) => card.id !== id))
      void client.invalidateQueries({ queryKey: keys.campaigns })
      const changed = [keys.world(campaignId), keys.sessions(campaignId), ...(sessionId ? [keys.session(sessionId)] : [])]
      await Promise.all(changed.map((queryKey) => client.invalidateQueries({ queryKey, refetchType: 'all' })))
    },
    onError: async (error) => {
      if (hasStatus(error, 409) || hasStatus(error, 404)) await client.invalidateQueries({ queryKey: keys.suggestion(id) })
    },
  })
}

export function useDiscardSuggestion() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: Id) => api.delete(`/suggestions/${id}`, { keepalive: true }),
    onSuccess: (_, id) => client.setQueryData<SuggestionCard[]>(keys.suggestions, (cards) => cards?.filter((card) => card.id !== id)),
    onSettled: () => client.invalidateQueries({ queryKey: keys.suggestions }),
  })
}
