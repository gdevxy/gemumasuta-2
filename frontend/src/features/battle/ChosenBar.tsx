import type { Combatant, Id } from '@/api/contract'
import { Button, useWorld } from '@/ui'
import { FaceOf } from './FaceOf'
import { stateOf } from './TurnOrder'

/** On a small screen the details are far below the map, so it says here who was touched. */
export const ChosenBar = ({ combatant, portraitId, onDetails }: { combatant: Combatant; portraitId: Id | null; onDetails: () => void }) => {
  const { badlyHurt } = useWorld()
  return (
    <div className="flex items-center gap-3 border-t border-line bg-sheet px-4 py-2.5 lg:hidden">
      <FaceOf combatant={combatant} portraitId={portraitId} />
      <p className="min-w-0 flex-1 leading-tight"><b className="block truncate">{combatant.name}</b><span className="text-[15px]">{stateOf(combatant, false, badlyHurt)}</span></p>
      <Button onClick={onDetails}>Details</Button>
    </div>
  )
}
