import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, hasStatus, noneWhenUnknown } from './client'
import type { Connection, ConnectionQuestion, Id } from './contract'
import { keys } from './keys'

export function useConnections() {
  return useQuery({ queryKey: keys.connections, queryFn: ({ signal }) => api.get<Connection[]>('/connections', { signal }).catch(noneWhenUnknown) })
}

export function useConnectionQuestion(state: string) {
  return useQuery({
    queryKey: keys.connectionQuestion(state),
    staleTime: Infinity,
    queryFn: ({ signal }) => api.get<ConnectionQuestion>(`/connections/question?${new URLSearchParams({ state })}`, { signal }),
  })
}

/** One that is already gone counts as removed. */
export function useRemoveConnection() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (connectionId: Id) => api.delete(`/connections/${connectionId}`).catch((error: unknown) => {
        if (!hasStatus(error, 404)) throw error
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.connections }),
  })
}

/** One change after the other, so that the last word counts, and it is said even when the page closes. */
export function useLetReadBooks(id: Id) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `books-${id}` },
    mutationFn: (books: boolean) => api.put<Connection>(`/connections/${id}`, { books }, { keepalive: true }),
    onMutate: () => client.cancelQueries({ queryKey: keys.connections }),
    onSuccess: (changed) => client.setQueryData<Connection[]>(keys.connections, (all) => all?.map((connection) => (connection.id === changed.id ? changed : connection))),
    onError: () => client.invalidateQueries({ queryKey: keys.connections }),
  })
}
