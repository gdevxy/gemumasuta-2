import { createContext, type ReactNode, useContext, useEffect } from 'react'
import type { GameKey } from '@/api/contract'

const GameContext = createContext<GameKey>('shadowrun-6e')

/** The game whose face the surrounding screen wears. */
export const useGameFace = () => useContext(GameContext)

/** Gives everything inside the look of a game. */
export function GameFace({ game, children, className }: { game: GameKey; children: ReactNode; className?: string }) {
  return (
    <GameContext value={game}>
      <div data-game={game} className={className}>
        {children}
      </div>
    </GameContext>
  )
}

/** Gives the whole page the look of a game, including drawers and messages. */
export function GamePage({ game, children }: { game: GameKey; children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement
    root.dataset.game = game
    return () => {
      delete root.dataset.game
    }
  }, [game])
  return <GameContext value={game}>{children}</GameContext>
}
