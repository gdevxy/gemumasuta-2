import type { Battle, Combatant, Measure } from '@/api/contract'
import { describeSight, sightBetween } from '@/battleground'
import { opponentsOf } from './battle'

/** What lies between someone and the other side. What cover is worth stays with the rulebook. */
export const Standing = ({ combatant, battle, measure }: { combatant: Combatant; battle: Battle; measure: Measure }) => {
  const others = opponentsOf(combatant, battle)
  if (others.length === 0) return null
  const seen = others.map((other) => ({ other, sight: sightBetween(battle.map, combatant, other, measure) })).sort((one, two) => one.sight.distance - two.sight.distance)
  return (
    <div className="mt-4">
      <h4 className="font-bold">From where they stand</h4>
      <ul className="mt-1">
        {seen.map(({ other, sight }) => (
          <li key={other.id} className="border-b border-line py-1.5 leading-snug last:border-0">
            <b>{other.name}</b> <span className={sight.blockedBy ? 'text-mute' : ''}>{describeSight(sight, measure)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
