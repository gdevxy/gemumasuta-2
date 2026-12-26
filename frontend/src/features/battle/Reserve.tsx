import type { Battlefield } from '@/api/contract'
import { IconButton } from '@/ui'
import type { BattleActions } from './useBattleActions'

/** What the game master has left to spend, such as Malice. */
export const Reserve = ({ pool, actions }: { pool: NonNullable<Battlefield['pool']>; actions: BattleActions }) => {
  const left = actions.battle.pool
  return (
    <section aria-label={pool.name} className="rounded-panel bg-panel px-4 py-3">
      <div className="flex items-center gap-3">
        <h2 className="flex-1 font-display text-heading">{pool.name}</h2>
        <IconButton filled icon="minus" label={`Spend one ${pool.name}`} disabled={left === 0} onClick={() => void actions.setPool(left - 1)} />
        <output className="min-w-10 text-center font-display text-[38px]">{left}</output>
        <IconButton filled icon="add" label={`One more ${pool.name}`} onClick={() => void actions.setPool(left + 1)} />
      </div>
      <p className="mt-1 text-[15px] leading-snug text-mute">{pool.rule}.</p>
    </section>
  )
}
