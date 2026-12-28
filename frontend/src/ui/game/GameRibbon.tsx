import type { GameKey } from '@/api/contract'
import { useGames } from '@/api/ruleset'
import { classes } from '../classes'
import { worldOf } from '../worlds'
import { GameEmblem } from './GameEmblem'
import './ribbon.css'

/** Says which game something is for, in the look of that game. In a card with room the name is the whole one. */
export function GameRibbon({ game, className }: { game: GameKey; className?: string }) {
  const { name } = worldOf(game)
  const whole = useGames().data?.find(({ key }) => key === game)?.name ?? name
  const rest = whole.startsWith(name) ? whole.slice(name.length) : ''
  return (
    <span data-game={game} data-ribbon className={classes('ribbon', className)}>
      <GameEmblem game={game} className="ribbon-emblem" />
      <span className="ribbon-band">
        <span className="ribbon-name">{name}{rest && <span className="ribbon-rest">{rest}</span>}</span>
      </span>
    </span>
  )
}
