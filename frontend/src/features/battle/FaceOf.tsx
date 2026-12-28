import type { Combatant, Id } from '@/api/contract'
import { Face } from '@/battleground'
import { isPlayer } from './battle'

export const FaceOf = ({ combatant, portraitId, out = combatant.out, className }: { combatant: Combatant; portraitId: Id | null; out?: boolean; className?: string }) => (
  <Face name={combatant.name} portraitId={portraitId} player={isPlayer(combatant)} friend={combatant.side === 'PLAYERS'} out={out} className={className} />
)
