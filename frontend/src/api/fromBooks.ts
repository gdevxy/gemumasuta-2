import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, hasStatus } from './client'
import type { BookAnswer, GameKey, Id, PersonDraft } from './contract'
import { keys } from './keys'

/** An answer costs the GM money, so one that was given is kept for the evening and never asked for by itself again. */
const ONCE = { staleTime: Infinity, gcTime: 6 * 60 * 60_000, retry: false, refetchOnReconnect: false, refetchOnWindowFocus: false } as const

/** The frontend can be live before a backend that thinks about books. Once it said so, nothing offers it until the page is opened again. */
export function useBooksCanAnswer() {
  return useQuery({ queryKey: keys.booksCanAnswer, queryFn: () => true, initialData: true, staleTime: Infinity, gcTime: Infinity }).data
}

async function thinking<Answer>(client: QueryClient, ask: () => Promise<Answer>) {
  try {
    return await ask()
  } catch (error) {
    if (hasStatus(error, 404)) client.setQueryData(keys.booksCanAnswer, false)
    throw error
  } finally {
    void client.invalidateQueries({ queryKey: keys.assistant })
  }
}

export interface BookQuestion { game: GameKey; campaignId: Id | null; question: string }

const answerKey = ({ game, campaignId, question }: BookQuestion) => keys.bookAnswer(game, campaignId, question)

/** Asks when it appears, and calls the question off when it goes away before the answer is there. */
export function useBookAnswer(asked: BookQuestion) {
  const client = useQueryClient()
  return useQuery({
    ...ONCE,
    queryKey: answerKey(asked),
    queryFn: ({ signal }) => thinking(client, () => api.post<BookAnswer>('/assistant/look-up', asked, { signal })),
  })
}

export function useIsAnswered(asked: BookQuestion) {
  return useQueryClient().getQueryData(answerKey(asked)) !== undefined
}

export interface SomebodyInABook { campaignId: Id; bookId: Id; page: number; name: string }

export function useFromBook(asked: SomebodyInABook, enabled: boolean) {
  const client = useQueryClient()
  return useQuery({
    ...ONCE,
    queryKey: keys.fromBook(asked.campaignId, asked.bookId, asked.page, asked.name),
    enabled,
    queryFn: ({ signal }) => thinking(client, () => api.post<PersonDraft>('/assistant/from-book', asked, { signal })),
  })
}
