import { createContext, type ReactNode, useContext, useEffect } from 'react'
import type { GameKey } from '@/api/contract'
import { faceOf } from '@/faces'

const FaceContext = createContext(faceOf())

/** The face the surrounding screen wears. */
export const useFace = () => useContext(FaceContext)

/** Gives everything inside the look of a game. */
export function GameFace({ game, children, className }: { game: GameKey; children: ReactNode; className?: string }) {
  const face = faceOf(game)
  return (
    <FaceContext value={face}>
      <div data-game={face.key} className={className}>
        {children}
      </div>
    </FaceContext>
  )
}

/** Gives the whole page the look of a game, including drawers and messages. */
export function GamePage({ game, children }: { /** Missing while nobody knows it. */ game?: GameKey; children: ReactNode }) {
  const face = faceOf(game)
  useEffect(() => {
    const root = document.documentElement
    root.dataset.game = face.key
    return () => {
      delete root.dataset.game
    }
  }, [face])
  return <FaceContext value={face}>{children}</FaceContext>
}
