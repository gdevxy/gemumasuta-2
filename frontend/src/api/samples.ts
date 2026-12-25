import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Id, Sample } from './contract'
import { keys } from './keys'

export function useSamples() {
  return useQuery({
    queryKey: keys.samples,
    staleTime: Infinity,
    queryFn: ({ signal }) => api.get<Sample[]>('/samples', { signal }),
  })
}

export function useCopySample() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (key: string) => api.post<{ campaignId: Id; sessionId: Id }>(`/samples/${key}`),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.campaigns }),
  })
}
