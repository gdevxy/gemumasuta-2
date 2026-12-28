import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type RequestOptions } from './client'
import type { Campaign, CampaignCard, Fact, Id, NewCampaign, Origin, Person, PersonDraft, Player, Secret, World } from './contract'
import { keys } from './keys'

export const readWorld = (campaignId: Id, options?: RequestOptions) => api.get<World>(`/campaigns/${campaignId}`, options)
/** A story as the GM writes it. The portraits of the players come and go on their own. */
export type WrittenCampaign = Omit<Campaign, 'party'> & { party?: Omit<Player, 'portraitId'>[] }

/** The names go along with the party, because a server from before players had an id reads nothing else. */
export const writeCampaign = ({ party, players, ...campaign }: WrittenCampaign, options?: RequestOptions) =>
  api.put<Campaign>(`/campaigns/${campaign.id}`, { ...campaign, party, players: party ? party.map(({ name }) => name).filter(Boolean) : players }, options)
export const writePerson = (campaignId: Id, person: Person, options?: RequestOptions) =>
  api.put<Person>(`/campaigns/${campaignId}/people/${person.id}`, person, options)
export const writeSecret = (campaignId: Id, secret: Secret, options?: RequestOptions) =>
  api.put<Secret>(`/campaigns/${campaignId}/secrets/${secret.id}`, { text: secret.text }, options)

export const replaceById = <T extends { id: Id }>(items: T[], item: T) =>
  items.some(({ id }) => id === item.id) ? items.map((old) => (old.id === item.id ? item : old)) : [...items, item]
const withoutId = <T extends { id: Id }>(items: T[], id: Id) => items.filter((item) => item.id !== id)

export function patchWorld(client: QueryClient, campaignId: Id, patch: (world: World) => World) {
  void client.cancelQueries({ queryKey: keys.world(campaignId) })
  client.setQueryData<World>(keys.world(campaignId), (world) => world && patch(world))
}

/** Whoever would stand in a fight: a player with neither a name nor a face is nobody yet. */
export const whoPlays = ({ party, players }: Campaign): Pick<Player, 'name' | 'portraitId'>[] =>
  party?.filter(({ name, portraitId }) => name || portraitId) ?? players.map((name) => ({ name, portraitId: null }))

export function useCampaigns() {
  return useQuery({ queryKey: keys.campaigns, queryFn: ({ signal }) => api.get<CampaignCard[]>('/campaigns', { signal }) })
}

export function useWorld(campaignId: Id | undefined) {
  return useQuery({
    queryKey: keys.world(campaignId ?? ''),
    enabled: campaignId !== undefined,
    queryFn: ({ signal }) => readWorld(campaignId ?? '', { signal }),
  })
}

export function useCreateCampaign() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (campaign: NewCampaign) => api.post<World>('/campaigns', campaign),
    onSuccess: (world) => {
      client.setQueryData(keys.world(world.campaign.id), world)
      return client.invalidateQueries({ queryKey: keys.campaigns })
    },
  })
}

export function useRemoveCampaign() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (campaignId: Id) => api.delete(`/campaigns/${campaignId}`),
    onSuccess: () => Promise.all([keys.campaigns, keys.suggestions].map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}

/** Shown at once, and taken back when it could not be kept. */
export function usePinCampaign() {
  const client = useQueryClient()
  const show = (campaignId: Id, pinned: boolean) =>
    client.setQueryData<CampaignCard[]>(keys.campaigns, (cards) => cards?.map((card) => (card.id === campaignId ? { ...card, pinned } : card)))
  return useMutation({
    scope: { id: 'pins-of-stories' },
    mutationFn: ({ campaignId, pinned }: { campaignId: Id; pinned: boolean }) => api.put(`/campaigns/${campaignId}/pin`, { pinned }),
    onMutate: async ({ campaignId, pinned }) => {
      await client.cancelQueries({ queryKey: keys.campaigns })
      show(campaignId, pinned)
    },
    onError: (_, { campaignId, pinned }) => show(campaignId, !pinned),
  })
}

export function useAddPerson(campaignId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (person: PersonDraft) => api.post<Person>(`/campaigns/${campaignId}/people`, person),
    onSuccess: (person) =>
      patchWorld(client, campaignId, (world) => ({ ...world, people: replaceById(world.people, person) })),
  })
}

export function useRemovePerson(campaignId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (personId: Id) => api.delete(`/campaigns/${campaignId}/people/${personId}`, { keepalive: true }),
    onSuccess: (_, personId) =>
      patchWorld(client, campaignId, (world) => ({ ...world, people: withoutId(world.people, personId) })),
  })
}

export function useAddSecret(campaignId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (text: string) => api.post<Secret>(`/campaigns/${campaignId}/secrets`, { text }),
    onSuccess: (secret) =>
      patchWorld(client, campaignId, (world) => ({ ...world, secrets: replaceById(world.secrets, secret) })),
  })
}

export function useRemoveSecret(campaignId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (secretId: Id) => api.delete(`/campaigns/${campaignId}/secrets/${secretId}`, { keepalive: true }),
    onSuccess: (_, secretId) =>
      patchWorld(client, campaignId, (world) => ({ ...world, secrets: withoutId(world.secrets, secretId) })),
  })
}

export function useAddFact(campaignId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (fact: { text: string; origin: Origin }) => api.post<Fact>(`/campaigns/${campaignId}/facts`, fact),
    onSuccess: (fact) => patchWorld(client, campaignId, (world) => ({ ...world, facts: replaceById(world.facts, fact) })),
  })
}

export function useRemoveFact(campaignId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (factId: Id) => api.delete(`/campaigns/${campaignId}/facts/${factId}`, { keepalive: true }),
    onSuccess: (_, factId) =>
      patchWorld(client, campaignId, (world) => ({ ...world, facts: withoutId(world.facts, factId) })),
  })
}
