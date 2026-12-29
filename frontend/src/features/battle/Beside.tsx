import { useState } from 'react'
import type { Battle, Blow, Combatant, DamageTrack, Id } from '@/api/contract'
import { classes, Disclosure } from '@/ui'
import { halfOf, isPlayer } from './battle'
import { isGraded } from './graded'

type Share = 'whole' | 'half'
type Shares = ReadonlyMap<Id, Share>

const SHARES: { share: Share; name: string }[] = [{ share: 'whole', name: 'All' }, { share: 'half', name: 'Half' }]
const NOBODY: Shares = new Map()

/** Whoever is hit together with somebody, and how much of it each of them takes. */
export const useBeside = (track: DamageTrack, combatant: Combatant, battle: Battle) => {
  const [others, setOthers] = useState(NOBODY)
  const near = battle.combatants.filter((one) => one.id !== combatant.id && !isPlayer(one) && !one.out
    && one.profile?.tracks.some((other) => other.key === track.key && isGraded(other) === isGraded(track)))
  return {
    near,
    others,
    choose: (id: Id, share: Share) => setOthers((current) => {
      const next = new Map(current)
      if (current.get(id) === share) next.delete(id)
      else next.set(id, share)
      return next
    }),
    blowsOf: (amount: number): Blow[] => [[combatant.id, 'whole'] as const, ...others]
      .map(([combatantId, share]) => ({ combatantId, amount: share === 'half' ? Math.sign(amount) * halfOf(Math.abs(amount)) : amount }))
      .filter((blow) => blow.amount !== 0),
    clear: () => setOthers(NOBODY),
    /** After a blow that did not arrive, unless somebody else was chosen since. */
    restore: () => setOthers((since) => (since.size > 0 ? since : others)),
  }
}

export const Beside = ({ near, others, choose }: Pick<ReturnType<typeof useBeside>, 'near' | 'others' | 'choose'>) => near.length === 0 ? null : (
  <Disclosure title={others.size > 0 ? `With ${others.size} more` : 'Others as well'} className="mt-1.5 bg-soft!">
    <ul>
      {near.map(({ id, name }) => (
        <li key={id} role="group" aria-label={name} className="flex items-center gap-1.5 py-1">
          <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
          {SHARES.map(({ share, name: word }) => (
            <button key={share} type="button" aria-pressed={others.get(id) === share} onClick={() => choose(id, share)}
              className={classes('min-h-11 min-w-13 rounded-control px-2.5 font-bold', others.get(id) === share ? 'bg-ink text-ground' : 'bg-soft hover:bg-soft-strong')}>
              {word}
            </button>
          ))}
        </li>
      ))}
    </ul>
  </Disclosure>
)
