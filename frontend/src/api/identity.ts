import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, hasStatus } from './client'
import type { Me, SignInOptions } from './contract'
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

type Changeable = Pick<Me, 'name' | 'vignette' | 'language'>

const changed = (me: Me, change: Partial<Changeable>): Me => ({ ...me, ...change, name: change.name?.trim() || me.name })

/** What was chosen after the change that is just being answered. They are saved one after the other. */
const chosenSince = (client: QueryClient) =>
  client.getMutationCache().findAll({ mutationKey: keys.me, status: 'pending' }).slice(1).map(({ state }) => state.variables as Partial<Changeable>)

const pickFrom = (me: Me, change: Partial<Changeable>): Partial<Changeable> =>
  Object.fromEntries(Object.keys(change).map((key) => [key, me[key as keyof Changeable]]))

/** Shown at once, and put back when it could not be saved. Whatever is not in the change stays as it is. */
export function useChangeMe() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: keys.me,
    scope: { id: 'me' },
    mutationFn: (change: Partial<Changeable>) => {
      const { name, vignette, language } = { ...client.getQueryData<Me>(keys.me), ...change }
      return api.put<Me>('/me', { name, vignette, language })
    },
    onMutate: (change) => {
      const before = client.getQueryData<Me | null>(keys.me)
      if (!before) return undefined
      client.setQueryData<Me>(keys.me, changed(before, change))
      return pickFrom(before, change)
    },
    onSuccess: (me) => client.setQueryData<Me>(keys.me, chosenSince(client).reduce(changed, me)),
    onError: (_, __, before) => client.setQueryData<Me | null>(keys.me, (me) => me && chosenSince(client).reduce(changed, { ...me, ...before })),
  })
}

export function useSignOut() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<undefined>('/sign-out', undefined, { keepalive: true }),
    onSuccess: () => {
      client.setQueryData(keys.me, null)
      client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== keys.me[0] })
    },
  })
}
