import type { GameKey } from '@/api/contract'
import { useGames } from '@/api/ruleset'
import { faceOf } from '@/faces'
import { classes } from '../classes'
import { GameEmblem } from './GameEmblem'
import { useNameOfGame } from './useNameOfGame'
import './ribbon.css'

/** Says which game something is for, in the look of that game. In a card with room the name is the whole one. */
export function GameRibbon({ game, className }: { game: GameKey; className?: string }) {
  const official = useGames().data?.find(({ key }) => key === game)?.name
  const name = useNameOfGame()(game)
  const whole = official ?? name
  const rest = whole.startsWith(name) ? whole.slice(name.length) : ''
  return (
    <span data-game={faceOf(game).key} data-ribbon className={classes('ribbon', className)}>
      <GameEmblem game={game} className="ribbon-emblem" />
      <span className="ribbon-band">
        <span className="ribbon-name">{name}{rest && <span className="ribbon-rest">{rest}</span>}</span>
      </span>
    </span>
  )
}
