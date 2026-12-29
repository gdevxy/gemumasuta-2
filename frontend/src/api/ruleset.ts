import { keepPreviousData, queryOptions, useQueries, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { CombatProfile, Game, GameKey, Id, Person } from './contract'
import { keys } from './keys'

/** The frontend goes live some minutes before a backend that knows about areas. */
const withAreas = (game: Game): Game => ({ ...game, battlefield: { ...game.battlefield, areas: (game.battlefield as Partial<Game['battlefield']>).areas ?? [] } })

/** Whether somebody may begin something new in it. */
export const isOffered = ({ offered = true }: Pick<Game, 'offered'>) => offered

export function useGames() {
  return useQuery({
    queryKey: keys.games,
    staleTime: Infinity,
    queryFn: async ({ signal }) => (await api.get<Game[]>('/games', { signal })).map(withAreas),
  })
}

const profileOf = (game: GameKey, sheet: Record<string, string>) => queryOptions({
  queryKey: keys.combatProfile(game, sheet),
  staleTime: Infinity,
  queryFn: ({ signal }) => api.post<CombatProfile>(`/games/${game}/combat-profile`, { sheet }, { signal }),
})

export const useCombatProfile = (game: GameKey, sheet: Record<string, string>) =>
  useQuery({ ...profileOf(game, sheet), placeholderData: keepPreviousData })

/** How many squares each of them is wide. Somebody whose sheet is still being read counts as one. */
export const useSpaces = (game: GameKey, people: Pick<Person, 'id' | 'sheet'>[]): ReadonlyMap<Id, number> => {
  const profiles = useQueries({ queries: people.map(({ sheet }) => profileOf(game, sheet)) })
  return new Map(people.map(({ id }, index) => [id, profiles[index]?.data?.space ?? 1]))
}
