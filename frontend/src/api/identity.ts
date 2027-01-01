import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, hasStatus } from './client'
import type { ConnectedSignIn, Me, SignInOptions, SignInProvider } from './contract'
import { keys } from './keys'

export const SIGN_IN_NAMES: Record<SignInProvider, string> = { google: 'Google', github: 'GitHub', discord: 'Discord' }

/** A newer server may name more than this page knows, and in an address anything can stand. */
export const isKnownSignIn = (name: string | null): name is SignInProvider => name !== null && Object.hasOwn(SIGN_IN_NAMES, name)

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

const onlyKnown = (options: SignInOptions): SignInOptions => ({ ...options, providers: options.providers.filter(isKnownSignIn) })

export function useSignInOptions() {
  return useQuery({
    queryKey: keys.signInOptions,
    queryFn: ({ signal }) => api.get<SignInOptions>('/sign-in-options', { signal }),
    select: onlyKnown,
  })
}

export const signInUrl = (provider: SignInProvider) => `/oauth2/authorization/${provider}`

/** null while the server knows of only one way for each account. */
export function useSignIns() {
  return useQuery({
    queryKey: keys.signIns,
    queryFn: ({ signal }) =>
      api.get<ConnectedSignIn[]>('/me/sign-ins', { signal }).catch((error: unknown) => {
        if (hasStatus(error, 404)) return null
        throw error
      }),
  })
}

/** The server connects only what was noted before the browser leaves, so that no link can connect a stranger. */
export function useConnectSignIn() {
  return useMutation({
    mutationFn: (provider: SignInProvider) => api.post<undefined>(`/me/sign-ins/${provider}`),
    onSuccess: (_, provider) => window.location.assign(`${signInUrl(provider)}?connect`),
  })
}

/** The name and email address can be those of another way afterwards. */
export function useRemoveSignIn() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (provider: SignInProvider) => api.delete(`/me/sign-ins/${provider}`),
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: keys.signIns }), client.invalidateQueries({ queryKey: keys.me })]),
  })
}

/** Nobody is signed in any more, and nothing of what was loaded is left. */
export const forgetWhoWasHere = (client: QueryClient) => {
  client.setQueryData(keys.me, null)
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== keys.me[0] })
}

export function useLocalSignIn() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<Me>('/sign-in/local'),
    onSuccess: (me) => {
      forgetWhoWasHere(client)
      client.setQueryData(keys.me, me)
    },
  })
}

type Changeable = Pick<Me, 'name' | 'vignette' | 'language' | 'picture'>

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
      return api.put<Me>('/me', { name, vignette, language, ...(change.picture !== undefined && { picture: change.picture?.provider ?? '' }) })
    },
    onMutate: (change) => {
      const before = client.getQueryData<Me | null>(keys.me)
      if (!before) return undefined
      client.setQueryData<Me>(keys.me, changed(before, change))
      return pickFrom(before, change)
    },
    onSuccess: (me) => client.setQueryData<Me | null>(keys.me, (now) => now && chosenSince(client).reduce(changed, me)),
    onError: (_, __, before) => client.setQueryData<Me | null>(keys.me, (me) => me && chosenSince(client).reduce(changed, { ...me, ...before })),
  })
}

/** Answers whether it was deleted just now. Whoever is signed out already cannot tell whether it is still there. */
export function useDeleteAccount() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () =>
      api.delete('/me').then(() => true, (error: unknown) => {
        if (hasStatus(error, 401)) return false
        throw error
      }),
    onSuccess: () => forgetWhoWasHere(client),
  })
}

/** Whoever is signed out already gets what they asked for. */
export const useSignOut = () =>
  useMutation({
    mutationFn: () =>
      api.post<undefined>('/sign-out', undefined, { keepalive: true }).catch((error: unknown) => {
        if (!hasStatus(error, 401)) throw error
      }),
  })
