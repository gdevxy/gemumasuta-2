import type { Battle, Combatant } from '@/api/contract'
import { centreOf, sightBetween } from '@/battleground'
import { opponentsOf } from './battle'

/** Who the selected one can see: a full line in the open, a broken one past cover, none when something is in the way. */
export const SightLines = ({ from, battle }: { from: Combatant; battle: Battle }) => (
  <g className="map-sights" aria-hidden="true">
    {opponentsOf(from, battle).map((other) => {
      const { blockedBy, behind } = sightBetween(battle.map, from, other)
      const [start, end] = [centreOf(from), centreOf(other)]
      return !blockedBy && <path key={other.id} d={`M${start.x} ${start.y}L${end.x} ${end.y}`} data-cover={behind !== null} />
    })}
  </g>
)
