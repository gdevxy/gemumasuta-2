import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Id, Person } from './contract'
import { patchWorld, replaceById } from './world'

export const pictureUrl = (pictureId: Id) => `/api/pictures/${pictureId}`

function useKeepPerson(campaignId: Id) {
  const client = useQueryClient()
  return (person: Person) =>
    patchWorld(client, campaignId, (world) => ({ ...world, people: replaceById(world.people, person) }))
}

export function usePaintPortrait(campaignId: Id) {
  const keep = useKeepPerson(campaignId)
  return useMutation({
    mutationFn: ({ personId, signal }: { personId: Id; signal?: AbortSignal }) =>
      api.post<Person>(`/campaigns/${campaignId}/people/${personId}/portrait`, undefined, { signal }),
    onSuccess: keep,
  })
}

export function useRemovePortrait(campaignId: Id) {
  const keep = useKeepPerson(campaignId)
  return useMutation({
    mutationFn: (personId: Id) => api.delete<Person>(`/campaigns/${campaignId}/people/${personId}/portrait`),
    onSuccess: keep,
  })
}
