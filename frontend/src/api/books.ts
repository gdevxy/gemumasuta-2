import { keepPreviousData, type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, hasStatus, noneWhenUnknown } from './client'
import type { Book, BookWords, Chapter, Found, GameKey, Id, Mark, Pin, Shelf } from './contract'
import { keys } from './keys'

const STILL_READING = 2500

export const fileUrl = (bookId: Id) => `/api/books/${bookId}/file`
export const coverUrl = (bookId: Id) => `/api/books/${bookId}/cover`

export const wordsOf = ({ game, title, kind, language }: BookWords): BookWords => ({ game, title, kind, language })

/** null while the server knows nothing about books yet. */
export function useShelf() {
  return useQuery({
    queryKey: keys.shelf,
    queryFn: ({ signal }) =>
      api.get<Shelf>('/books', { signal }).catch((error: unknown) => {
        if (hasStatus(error, 404)) return null
        throw error
      }),
    refetchInterval: ({ state }) => (state.data?.books.some((book) => book.state === 'READING') ? STILL_READING : false),
  })
}

export const patchBook = (client: QueryClient, bookId: Id, patch: Partial<Book>) =>
  client.setQueryData<Shelf | null>(keys.shelf, (shelf) => shelf && { ...shelf, books: shelf.books.map((book) => (book.id === bookId ? { ...book, ...patch } : book)) })

export function useWriteBook() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, words }: { id: Id; words: BookWords }) => api.put<Book>(`/books/${id}`, words),
    onSuccess: async (book) => {
      await client.cancelQueries({ queryKey: keys.shelf })
      patchBook(client, book.id, book)
      await client.invalidateQueries({ queryKey: keys.shelf })
    },
  })
}

/** One that is already gone counts as removed. */
export function useRemoveBook() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (bookId: Id) => api.delete(`/books/${bookId}`).catch((error: unknown) => {
      if (!hasStatus(error, 404)) throw error
    }),
    onSuccess: async (_, bookId) => {
      await client.cancelQueries({ queryKey: keys.shelf })
      client.setQueryData<Shelf | null>(keys.shelf, (shelf) => shelf && { ...shelf, books: shelf.books.filter(({ id }) => id !== bookId) })
      void client.invalidateQueries({ queryKey: keys.shelf })
      void client.invalidateQueries({ queryKey: ['pins'] })
      client.removeQueries({ queryKey: ['found'] })
    },
  })
}

export function useContents(bookId: Id, enabled = true) {
  return useQuery({
    queryKey: keys.contents(bookId),
    enabled,
    queryFn: ({ signal }) => api.get<Chapter[]>(`/books/${bookId}/contents`, { signal }).catch(noneWhenUnknown),
  })
}

interface Question { game: GameKey; words: string; bookId?: Id; limit: number }

export const FEWEST_LETTERS = 2

/** What was found before stays until something newer is there, and a question that is no longer asked is called off. */
export function useFound({ game, words, bookId, limit }: Question) {
  const question = new URLSearchParams({ game, q: words, limit: String(limit), ...(bookId && { book: bookId }) })
  return useQuery<Found>({
    queryKey: keys.found(game, words, bookId ?? null, limit),
    enabled: words.length >= FEWEST_LETTERS,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    refetchInterval: ({ state }) => (state.data && state.data.reading > 0 ? STILL_READING * 2 : false),
    queryFn: ({ signal }) => api.get<Found>(`/books/search?${question}`, { signal }),
  })
}

export function useMarks(bookId: Id, page: number, words: string) {
  return useQuery({
    queryKey: keys.marks(bookId, page, words),
    enabled: words !== '',
    staleTime: Infinity,
    queryFn: ({ signal }) => api.get<Mark[]>(`/books/${bookId}/pages/${page}/marks?${new URLSearchParams({ q: words })}`, { signal }).catch(noneWhenUnknown),
  })
}

/** Losing it costs a page or two, so nobody is told when it could not be kept. */
export function keepPlace(client: QueryClient, bookId: Id, page: number) {
  patchBook(client, bookId, { place: page })
  void api.put(`/books/${bookId}/place`, { page }, { keepalive: true }).catch(() => undefined)
}

export function usePins(campaignId: Id | null) {
  return useQuery({
    queryKey: keys.pins(campaignId ?? ''),
    enabled: campaignId !== null,
    queryFn: ({ signal }) => api.get<Pin[]>(`/campaigns/${campaignId}/pins`, { signal }).catch(noneWhenUnknown),
  })
}

export type NewPin = Pick<Pin, 'bookId' | 'page' | 'title'>

export function usePinning(campaignId: Id) {
  const client = useQueryClient()
  const store = async (pins: Pin[]) => {
    await client.cancelQueries({ queryKey: keys.pins(campaignId) })
    client.setQueryData(keys.pins(campaignId), pins)
  }
  const scope = { id: `pins ${campaignId}` }
  const pin = useMutation({
    scope,
    mutationFn: ({ bookId, page, title }: NewPin) => api.post<Pin[]>(`/campaigns/${campaignId}/pins`, { bookId, page, title }),
    onSuccess: store,
  })
  const unpin = useMutation({
    scope,
    mutationFn: (pinId: Id) => api.delete<Pin[]>(`/campaigns/${campaignId}/pins/${pinId}`),
    onSuccess: store,
    onError: () => client.invalidateQueries({ queryKey: keys.pins(campaignId) }),
  })
  return { pin, unpin }
}
