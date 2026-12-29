import { useState } from 'react'
import type { Combatant, Game, Id } from '@/api/contract'
import { Button, classes, Icon, initials, useToast, useFace } from '@/ui'
import { conditionWord } from '@/battleground'
import { inSquads, isAlly, isPlayer, isPool, nameOfSquad } from './battle'
import { FaceOf } from './FaceOf'
import type { BattleActions } from './useBattleActions'

const Score = ({ combatant, onSet }: { combatant: Combatant; onSet: (score: number) => void }) => {
  const known = combatant.initiative === null ? '' : String(combatant.initiative)
  const [typed, setTyped] = useState<string | null>(null)
  const commit = () => {
    if (typed !== null && typed !== '' && typed !== '-' && typed !== known) onSet(Number(typed))
    setTyped(null)
  }
  return (
    <input type="text" inputMode="numeric" placeholder="?" maxLength={3} aria-label={`Initiative of ${combatant.name}`}
      value={typed ?? known} onChange={(event) => setTyped(event.target.value.replace(/(?!^-)\D/g, ''))} onBlur={commit}
      onFocus={(event) => event.target.select()} onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      className="h-full min-h-12 w-13 shrink-0 bg-transparent text-center font-display text-[25px] placeholder:text-current placeholder:opacity-60" />
  )
}

/** What is left of a pool of points. Levels already say it in words. */
const leftOf = ({ profile, damage, condition }: Combatant) => {
  const pool = profile?.tracks.find(isPool)
  return pool && condition !== 'OUT' && `${pool.outAt - (damage[pool.key] ?? 0)} left`
}

export const stateOf = (combatant: Combatant, askForScore: boolean, badlyHurt: string) => {
  if (askForScore) return 'Ask for initiative'
  const condition = combatant.out ? 'out' : conditionWord(combatant.condition, badlyHurt)
  const words = [isAlly(combatant) && 'ally', isPlayer(combatant) && !combatant.out ? 'player' : condition, !combatant.out && leftOf(combatant), ...combatant.marks.map((mark) => mark.toLowerCase()), combatant.hidden && 'hidden'].filter(Boolean).join(', ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const Go = ({ name, now, went, theirSide, onGo }: { name: string; now: boolean; went: boolean; theirSide: boolean; onGo: () => void }) => (
  <button type="button" onClick={onGo}
    className={classes('mr-1.5 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-3.5 font-bold text-ink', now ? 'bg-sheet' : went ? 'text-mute!' : theirSide ? 'bg-accent text-on-accent! hover:bg-accent-strong' : 'bg-soft hover:bg-soft-strong')}>
    {now ? 'Again' : went ? 'Went' : 'Go'}<span className="sr-only">{now ? ` for ${name}, in a new round` : ` now, ${name}`}</span>{!went && <Icon name="forward" size={17} />}
  </button>
)

const Squad = ({ name, squad, selectedId, onSelect }: { name: string; squad: Combatant[]; selectedId: string | null; onSelect: (combatantId: string) => void }) => {
  const { badlyHurt } = useFace()
  return (
    <div role="group" aria-label={name} className="min-w-0 flex-1 py-2 pr-2 pl-2.5 leading-tight">
      <b>{name}</b> <span className="text-[15px]">{squad.filter(({ out }) => !out).length} of {squad.length} standing</span>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {squad.map((one) => (
          <button key={one.id} type="button" onClick={() => onSelect(one.id)} aria-pressed={one.id === selectedId}
            className={classes('grid min-h-11 min-w-11 place-items-center rounded-control px-1.5 font-bold', one.id === selectedId ? 'bg-ink text-ground' : 'bg-soft hover:bg-soft-strong', one.out && 'line-through opacity-55', one.condition === 'HURT' && 'shadow-[inset_0_-3px_0_var(--foe)]')}>
            <span aria-hidden="true">{initials(one.name)}</span><span className="sr-only">{one.name}. {stateOf(one, false, badlyHurt)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

interface Props {
  game: Game
  actions: BattleActions
  portraitOf: (combatant: Combatant) => Id | null
  selectedId: string | null
  onSelect: (combatantId: string) => void
  onTurn: () => void
}

export const TurnOrder = ({ game, actions, portraitOf, selectedId, onSelect, onTurn }: Props) => {
  const { battle } = actions
  const toast = useToast()
  const { badlyHurt, turnHelp } = useFace()
  const called = game.turnOrder !== 'INITIATIVE'
  const { players } = game.words
  const asked = battle.nextSide === 'PLAYERS' ? `Now one of the ${players}${battle.combatants.some((one) => isAlly(one) && !one.out) ? ' or an ally' : ''}` : battle.nextSide === 'FOES' ? 'Now somebody on your side' : 'Who goes now?'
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
      {called && <p className="mb-2 rounded-panel bg-panel px-4 py-2.5 font-bold">{asked}{turnHelp && <span className="mt-0.5 block text-[15px] leading-snug font-normal text-mute">{turnHelp}</span>}</p>}
      <ol className="grid gap-1 sm:max-lg:grid-cols-2">
        {inSquads(battle.combatants).map((squad) => {
          const [first] = squad
          if (!first) return null
          const now = squad.some(({ id }) => id === battle.turnOf)
          const chosen = squad.some(({ id }) => id === selectedId)
          const next = squad.find(({ out }) => !out)
          const name = squad.length > 1 ? nameOfSquad(squad) : first.name
          return (
            <li key={first.id} aria-current={now ? 'true' : undefined}
              className={classes('flex min-h-13 items-center overflow-hidden rounded-[min(var(--round-panel),14px)]',
                now ? 'bg-accent text-on-accent' : 'bg-panel', chosen && 'shadow-[inset_0_0_0_3px_var(--ink)]')}>
              {!called && <Score key={first.initiative} combatant={first} onSet={(score) => void actions.setInitiative(first.id, score)} />}
              {squad.length > 1
                ? (
                    <>
                      <FaceOf combatant={first} portraitId={portraitOf(first)} out={!next} className={classes('mt-2 size-10 self-start', called && 'ml-2.5')} />
                      <Squad name={name} squad={squad} selectedId={selectedId} onSelect={onSelect} />
                    </>
                  )
                : (
                    <button type="button" onClick={() => onSelect(first.id)} aria-pressed={chosen}
                      className={classes('flex min-h-12 min-w-0 flex-1 items-center gap-2.5 py-1.5 pr-3 text-left leading-tight', called && 'pl-2.5')}>
                      <FaceOf combatant={first} portraitId={portraitOf(first)} />
                      <span className={classes('min-w-0', first.out && 'opacity-60')}>
                        <b className={classes('block truncate', first.out && 'line-through')}>{first.name}</b>
                        <span className="block text-[15px]">{stateOf(first, !called && first.initiative === null, badlyHurt)}</span>
                      </span>
                    </button>
                  )}
              {called && next && (
                <Go name={name} now={now} went={!now && next.hadTheirTurn} theirSide={battle.nextSide === first.side} onGo={() => void giveTurn(next.id)} />
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
