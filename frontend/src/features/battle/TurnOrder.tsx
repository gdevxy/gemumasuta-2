import { useState } from 'react'
import type { Combatant, Game } from '@/api/contract'
import { Button, classes, Icon, useToast } from '@/ui'
import { isPlayer } from './battle'
import { conditionWord } from '@/battleground'
import type { BattleActions } from './useBattleActions'

const Score = ({ combatant, onSet }: { combatant: Combatant; onSet: (score: number) => void }) => {
  const known = combatant.initiative === null ? '' : String(combatant.initiative)
  const [typed, setTyped] = useState<string | null>(null)
  const commit = () => {
    if (typed !== null && typed !== '' && typed !== known) onSet(Number(typed))
    setTyped(null)
  }
  return (
    <input type="text" inputMode="numeric" placeholder="?" maxLength={3} aria-label={`Initiative of ${combatant.name}`}
      value={typed ?? known} onChange={(event) => setTyped(event.target.value.replace(/\D/g, ''))} onBlur={commit}
      onFocus={(event) => event.target.select()} onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      className="h-full min-h-12 w-13 shrink-0 bg-transparent text-center font-display text-[25px] placeholder:text-current placeholder:opacity-60" />
  )
}

const stateOf = (combatant: Combatant, askForScore: boolean) => {
  if (askForScore) return 'Ask for initiative'
  const condition = combatant.out ? 'out' : conditionWord(combatant.condition)
  const words = [isPlayer(combatant) && !combatant.out ? 'player' : condition, combatant.hidden && 'hidden'].filter(Boolean).join(', ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

interface Props {
  game: Game
  actions: BattleActions
  selectedId: string | null
  onSelect: (combatantId: string) => void
  onTurn: () => void
}

export const TurnOrder = ({ game, actions, selectedId, onSelect, onTurn }: Props) => {
  const { battle } = actions
  const toast = useToast()
  const called = game.turnOrder === 'CALLED'
  const giveTurn = async (combatantId?: string) => {
    onTurn()
    const answer = await (combatantId ? actions.giveTurn(combatantId) : actions.nextTurn())
    if (combatantId && combatantId === battle.turnOf && answer?.round === battle.round) toast('Somebody still has to go this round')
  }
  return (
    <section aria-label="Turns">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 className="near-title mb-0!">Round {battle.round}</h2>
        {!called && <Button look="go" onClick={() => void giveTurn()}>{battle.turnOf ? 'Next turn' : 'First turn'}</Button>}
      </div>
      {called && <p className="mb-2 rounded-panel bg-panel px-4 py-2.5 font-bold">Who goes now?</p>}
      <ol className="grid gap-1 sm:max-lg:grid-cols-2">
        {battle.combatants.map((combatant) => {
          const now = combatant.id === battle.turnOf
          return (
            <li key={combatant.id} aria-current={now ? 'true' : undefined}
              className={classes('flex min-h-13 items-center overflow-hidden rounded-[min(var(--round-panel),14px)]',
                now ? 'bg-accent text-on-accent' : 'bg-panel', combatant.id === selectedId && 'shadow-[inset_0_0_0_3px_var(--ink)]')}>
              {!called && <Score key={combatant.initiative} combatant={combatant} onSet={(score) => void actions.setInitiative(combatant.id, score)} />}
              <button type="button" onClick={() => onSelect(combatant.id)} aria-pressed={combatant.id === selectedId}
                className={classes('min-h-12 min-w-0 flex-1 py-1.5 pr-3 text-left leading-tight', called && 'pl-4', combatant.out && 'opacity-60')}>
                <b className={classes('block truncate', combatant.out && 'line-through')}>{combatant.name}</b>
                <span className="block text-[15px]">{stateOf(combatant, !called && combatant.initiative === null)}</span>
              </button>
              {called && !combatant.out && (
                <button type="button" onClick={() => void giveTurn(combatant.id)}
                  className={classes('mr-1.5 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-3.5 font-bold text-ink', now ? 'bg-sheet' : 'bg-soft hover:bg-soft-strong')}>
                  {now ? 'Again' : 'Go'}<span className="sr-only">{now ? ` for ${combatant.name}, in a new round` : ` now, ${combatant.name}`}</span><Icon name="forward" size={17} />
                </button>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
