import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { CombatProfile, Game, GameKey } from './contract'
import { keys } from './keys'

export function useGames() {
  return useQuery({
    queryKey: keys.games,
    staleTime: Infinity,
    queryFn: ({ signal }) => api.get<Game[]>('/games', { signal }),
  })
}

export function useCombatProfile(game: GameKey, sheet: Record<string, string>) {
  return useQuery({
    queryKey: keys.combatProfile(game, sheet),
    staleTime: Infinity,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api.post<CombatProfile>(`/games/${game}/combat-profile`, { sheet }, { signal }),
  })
}
