import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, hasStatus } from './client'
import type { Me, Mood, SignInOptions } from './contract'
import { keys } from './keys'

/** null when signed out. */
export function useMe() {
  return useQuery({
    queryKey: keys.me,
    staleTime: Infinity,
    queryFn: ({ signal }) =>
      api.get<Me>('/me', { signal }).catch((error: unknown) => {
        if (hasStatus(error, 401)) return null
        throw error
      }),
  })
}

export function useSignInOptions() {
  return useQuery({
    queryKey: keys.signInOptions,
    queryFn: ({ signal }) => api.get<SignInOptions>('/sign-in-options', { signal }),
  })
}

export const signInUrl = (provider: SignInOptions['providers'][number]) => `/oauth2/authorization/${provider}`

export function useLocalSignIn() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<Me>('/sign-in/local'),
    onSuccess: (me) => client.setQueryData(keys.me, me),
  })
}

/** Shown at once, and put back when it could not be saved. */
export function useChangeLook() {
  const client = useQueryClient()
  return useMutation({
    scope: { id: 'look' },
    mutationFn: (look: { name: string; vignette: Mood | null }) => api.put<Me>('/me', look),
    onMutate: (look) => {
      const before = client.getQueryData<Me | null>(keys.me)
      if (before) client.setQueryData<Me>(keys.me, { ...before, vignette: look.vignette, name: look.name.trim() || before.name })
      return before
    },
    onSuccess: (me) => client.setQueryData(keys.me, me),
    onError: (_, __, before) => client.setQueryData(keys.me, before),
  })
}

export function useSignOut() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<undefined>('/sign-out'),
    onSuccess: () => {
      client.setQueryData(keys.me, null)
      client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== keys.me[0] })
    },
  })
}
