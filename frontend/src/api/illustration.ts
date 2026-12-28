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

/** Gives a person a portrait that was made elsewhere. */
export function useUploadPortrait(campaignId: Id) {
  const keep = useKeepPerson(campaignId)
  return useMutation({
    mutationFn: ({ personId, picture }: { personId: Id; picture: Blob }) => api.put<Person>(`/campaigns/${campaignId}/people/${personId}/portrait`, picture),
    onSuccess: keep,
  })
}

/** Reads what the painter is told about a person, always from the newest text. */
export const usePortraitDescription = (campaignId: Id) => async (personId: Id) =>
  (await api.get<{ text: string }>(`/campaigns/${campaignId}/people/${personId}/portrait/description`)).text

export function useRemovePortrait(campaignId: Id) {
  const keep = useKeepPerson(campaignId)
  return useMutation({
    mutationFn: (personId: Id) => api.delete<Person>(`/campaigns/${campaignId}/people/${personId}/portrait`),
    onSuccess: keep,
  })
}

/** Reads what a painter needs to know about the place of a scene. */
export const describePlace = async (sessionId: Id, sceneId: Id) =>
  (await api.get<{ text: string }>(`/sessions/${sessionId}/scenes/${sceneId}/picture/description`)).text

/** Keeps a picture of a place and answers its id. */
export function useUploadPicture(campaignId: Id) {
  return useMutation({
    mutationFn: async (picture: Blob) => (await api.post<{ id: Id }>(`/campaigns/${campaignId}/pictures`, picture)).id,
  })
}
