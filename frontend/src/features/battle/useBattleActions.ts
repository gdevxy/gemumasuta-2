import type { Battle, Id } from '@/api/contract'
import { useBattleCommands } from '@/api/play'
import { useAtOnce } from '@/features/play/useAtOnce'
import { damaging, givingTurn, hiding, moving, nextInOrder, puttingOut, scoring } from './battle'

/** The fight as the GM sees it, and what they can do to it. */
export const useBattleActions = (known: Battle) => {
  const commands = useBattleCommands(known.id)
  const { state: battle, send } = useAtOnce(known)

  return {
    battle,
    move: (combatantId: Id, { x, y }: { x: number; y: number }) =>
      send(() => commands.move.mutateAsync({ combatantId, x, y }), moving(combatantId, x, y)),
    setInitiative: (combatantId: Id, score: number) =>
      send(() => commands.setInitiative.mutateAsync({ combatantId, score }), scoring(combatantId, score)),
    setDamage: (combatantId: Id, track: string, level: number) =>
      send(() => commands.setDamage.mutateAsync({ combatantId, track, level }), damaging(combatantId, track, level)),
    setOut: (combatantId: Id, out: boolean) => send(() => commands.setOut.mutateAsync({ combatantId, out }), puttingOut(combatantId, out)),
    setHidden: (combatantId: Id, hidden: boolean) =>
      send(() => commands.setHidden.mutateAsync({ combatantId, hidden }), hiding(combatantId, hidden)),
    giveTurn: (combatantId: Id) => send(() => commands.turn.mutateAsync({ combatantId }), givingTurn(combatantId)),
    nextTurn: () => send(() => commands.turn.mutateAsync({}), givingTurn(nextInOrder(battle))),
    end: (ending: string) => send(() => commands.end.mutateAsync(ending)),
  }
}

export type BattleActions = ReturnType<typeof useBattleActions>
