import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type RequestOptions } from './client'
import type { Id, NewSession, Scene, SceneDraft, Session, SessionCard, SessionHead } from './contract'
import { keys } from './keys'
import { replaceById } from './world'

export const readSession = (sessionId: Id, options?: RequestOptions) => api.get<Session>(`/sessions/${sessionId}`, options)
export const writeSessionHead = (sessionId: Id, head: SessionHead, options?: RequestOptions) =>
  api.put<Session>(`/sessions/${sessionId}`, head, options)
export const writeScene = (sessionId: Id, scene: Scene, options?: RequestOptions) =>
  api.put<Scene>(`/sessions/${sessionId}/scenes/${scene.id}`, scene, options)

export function patchSession(client: QueryClient, sessionId: Id, patch: (session: Session) => Session) {
  void client.cancelQueries({ queryKey: keys.session(sessionId) })
  client.setQueryData<Session>(keys.session(sessionId), (session) => session && patch(session))
}

export const patchScene = (client: QueryClient, sessionId: Id, scene: Scene) =>
  patchSession(client, sessionId, (session) => ({ ...session, scenes: replaceById(session.scenes, scene) }))

export function useSessions(campaignId: Id | undefined) {
  return useQuery({
    queryKey: keys.sessions(campaignId ?? ''),
    enabled: campaignId !== undefined,
    queryFn: ({ signal }) => api.get<SessionCard[]>(`/campaigns/${campaignId}/sessions`, { signal }),
  })
}

export function useSession(sessionId: Id | undefined) {
  return useQuery({
    queryKey: keys.session(sessionId ?? ''),
    enabled: sessionId !== undefined,
    queryFn: ({ signal }) => readSession(sessionId ?? '', { signal }),
  })
}

export function useCreateSession() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ campaignId, session }: { campaignId: Id; session: NewSession }) =>
      api.post<Session>(`/campaigns/${campaignId}/sessions`, session),
    onSuccess: (session) => {
      client.setQueryData(keys.session(session.id), session)
      return client.invalidateQueries({ queryKey: keys.sessions(session.campaignId) })
    },
  })
}

export function useRemoveSession(campaignId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (sessionId: Id) => api.delete(`/sessions/${sessionId}`),
    onSuccess: () => Promise.all([keys.sessions(campaignId), keys.suggestions, keys.lastPlayed].map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}

export function useAddScene(sessionId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (scene: SceneDraft) => api.post<Scene>(`/sessions/${sessionId}/scenes`, scene),
    onSuccess: async (scene) => {
      patchScene(client, sessionId, scene)
      await client.invalidateQueries({ queryKey: keys.session(sessionId) })
    },
  })
}

export function useRemoveScene(sessionId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (sceneId: Id) => api.delete(`/sessions/${sessionId}/scenes/${sceneId}`, { keepalive: true }),
    onSuccess: async (_, sceneId) => {
      patchSession(client, sessionId, (session) => ({
        ...session,
        scenes: session.scenes.filter(({ id }) => id !== sceneId),
      }))
      await client.invalidateQueries({ queryKey: keys.session(sessionId) })
    },
  })
}
