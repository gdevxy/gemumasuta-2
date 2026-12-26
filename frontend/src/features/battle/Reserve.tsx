import type { Battlefield } from '@/api/contract'
import { Button, IconButton } from '@/ui'
import { isPlayer } from './battle'
import type { BattleActions } from './useBattleActions'

/** What the game master has left to spend, such as Malice. */
export const Reserve = ({ pool, actions }: { pool: NonNullable<Battlefield['pool']>; actions: BattleActions }) => {
  const { pool: left, round, combatants } = actions.battle
  const gain = pool.perPlayer * combatants.filter((one) => isPlayer(one) && !one.out).length + pool.perRound * round
  return (
    <section aria-label={pool.name} className="rounded-panel bg-panel px-4 py-3">
      <div className="flex items-center gap-3">
        <h2 className="flex-1 font-display text-heading">{pool.name}</h2>
        <IconButton filled icon="minus" label={`Spend one ${pool.name}`} disabled={left === 0} onClick={() => void actions.setPool(left - 1)} />
        <output className="min-w-10 text-center font-display text-[38px]">{left}</output>
        <IconButton filled icon="add" label={`One more ${pool.name}`} onClick={() => void actions.setPool(left + 1)} />
      </div>
      <p className="mt-1 text-[15px] leading-snug text-mute">{pool.rule}.</p>
      {gain > 0 && <Button className="mt-2.5" onClick={() => void actions.setPool(left + gain)}>Add {gain} for round {round}</Button>}
    </section>
  )
}
