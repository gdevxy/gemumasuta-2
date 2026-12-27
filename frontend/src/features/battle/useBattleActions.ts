import type { Area, Battle, Blow, Id, PieceState, Side } from '@/api/contract'
import { useBattleCommands } from '@/api/play'
import { useAtOnce } from '@/features/play/useAtOnce'
import { changingThing, damaging, givingTurn, hiding, hurting, leaving, lifting, marking, moving, nextInOrder, puttingOut, scoring, spending, takingSide, unexploring } from './battle'

/** The fight as the GM sees it, and what they can do to it. */
export const useBattleActions = (known: Battle) => {
  const commands = useBattleCommands(known.id)
  const { state: battle, send, busy } = useAtOnce(known)

  return {
    battle,
    /** Something is on its way to the server. */
    busy,
    move: (combatantId: Id, { x, y }: { x: number; y: number }) =>
      send(() => commands.move.mutateAsync({ combatantId, x, y }), moving(combatantId, x, y)),
    setInitiative: (combatantId: Id, score: number) =>
      send(() => commands.setInitiative.mutateAsync({ combatantId, score }), scoring(combatantId, score)),
    setDamage: (combatantId: Id, track: string, level: number) =>
      send(() => commands.setDamage.mutateAsync({ combatantId, track, level }), damaging(combatantId, track, level)),
    hurt: (track: string, blows: Blow[], area = false) => send(() => commands.hurt.mutateAsync({ track, blows, area }), hurting(track, blows)),
    setCondition: (combatantId: Id, condition: string, on: boolean) =>
      send(() => commands.setCondition.mutateAsync({ combatantId, condition, on }), marking(combatantId, condition, on)),
    setPool: (left: number) => send(() => commands.setPool.mutateAsync({ left }), spending(left)),
    join: (personId: Id, name: string, side: Side) => send(() => commands.join.mutateAsync({ personId, name, side })),
    takeSide: (combatantId: Id, side: Side) => send(() => commands.takeSide.mutateAsync({ combatantId, side }), takingSide(combatantId, side)),
    lay: (area: Omit<Area, 'id'> & { id: Id | null }) => send(() => commands.lay.mutateAsync(area)),
    lift: (areaId: Id) => send(() => commands.lift.mutateAsync({ areaId }), lifting(areaId)),
    undo: (what: string) => send(() => commands.undo.mutateAsync({ what })),
    leave: (combatantId: Id) => send(() => commands.leave.mutateAsync({ combatantId }), leaving(combatantId)),
    setOut: (combatantId: Id, out: boolean) => send(() => commands.setOut.mutateAsync({ combatantId, out }), puttingOut(combatantId, out)),
    setHidden: (combatantId: Id, hidden: boolean) =>
      send(() => commands.setHidden.mutateAsync({ combatantId, hidden }), hiding(combatantId, hidden)),
    changeThing: (index: number, state: PieceState | null) => send(() => commands.changeThing.mutateAsync({ index, state }), changingThing(index, state)),
    setUnexplored: (index: number, unexplored: boolean) =>
      send(() => commands.setUnexplored.mutateAsync({ index, unexplored }), unexploring(index, unexplored)),
    giveTurn: (combatantId: Id) => send(() => commands.turn.mutateAsync({ combatantId }), givingTurn(combatantId)),
    nextTurn: () => send(() => commands.turn.mutateAsync({}), givingTurn(nextInOrder(battle))),
    end: (ending: string) => send(() => commands.end.mutateAsync(ending)),
  }
}

export type BattleActions = ReturnType<typeof useBattleActions>
