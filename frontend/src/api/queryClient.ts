import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError, hasStatus, UNREACHABLE } from './client'
import { keys } from './keys'

const worthRetrying = (error: unknown) => error instanceof ApiError && (error.status === UNREACHABLE || error.status >= 500)

export function createQueryClient(): QueryClient {
  const signOutWhenRefused = (error: unknown) => {
    if (hasStatus(error, 401)) client.setQueryData(keys.me, null)
  }
  const client = new QueryClient({
    queryCache: new QueryCache({ onError: signOutWhenRefused }),
    mutationCache: new MutationCache({ onError: signOutWhenRefused }),
    defaultOptions: {
      queries: { staleTime: 30_000, retry: (count, error) => count < 2 && worthRetrying(error) },
    },
  })
  return client
}
