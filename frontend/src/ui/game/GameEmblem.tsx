import type { GameKey } from '@/api/contract'
import { faceOf } from '@/faces'
import { classes } from '../classes'

/** The sign of a game. */
export function GameEmblem({ game, className }: { game: GameKey; className?: string }) {
  const { key, Emblem } = faceOf(game)
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" data-emblem={key} className={classes('shrink-0', className)}>
      <Emblem />
    </svg>
  )
}
