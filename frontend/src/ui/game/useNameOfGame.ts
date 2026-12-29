import type { GameKey } from '@/api/contract'
import { useGames } from '@/api/ruleset'
import { faceOf, hasFace } from '@/faces'

/** What people call a game. One without a face goes by the name the server gives it, and has none until that is there. */
export function useNameOfGame() {
  const { data: games } = useGames()
  return (game: GameKey) => (hasFace(game) ? faceOf(game).name : (games?.find(({ key }) => key === game)?.name ?? ''))
}
