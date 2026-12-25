import type { Battle, Combatant, Id, PieceState } from '@/api/contract'

export const isPlayer = ({ personId }: Combatant) => personId === null

export const opponentsOf = (combatant: Combatant, { combatants }: Battle) =>
  combatant.out ? [] : combatants.filter((other) => isPlayer(other) !== isPlayer(combatant) && !other.out)

const changing = (combatantId: Id, change: (combatant: Combatant) => Partial<Combatant>) => (battle: Battle): Battle => ({
  ...battle,
  combatants: battle.combatants.map((one) => (one.id === combatantId ? { ...one, ...change(one) } : one)),
})

export const moving = (combatantId: Id, x: number, y: number) => changing(combatantId, () => ({ x, y }))
export const scoring = (combatantId: Id, initiative: number) => changing(combatantId, () => ({ initiative }))
export const puttingOut = (combatantId: Id, out: boolean) => changing(combatantId, () => ({ out }))
export const hiding = (combatantId: Id, hidden: boolean) => changing(combatantId, () => ({ hidden }))
export const damaging = (combatantId: Id, track: string, level: number) =>
  changing(combatantId, ({ damage }) => ({ damage: { ...damage, [track]: level } }))
const at = <T>(items: T[], index: number, change: Partial<T>) => items.map((item, position) => (position === index ? { ...item, ...change } : item))

export const changingThing = (index: number, state: PieceState | null) => (battle: Battle): Battle =>
  ({ ...battle, map: { ...battle.map, pieces: at(battle.map.pieces, index, { state }) } })

export const unexploring = (index: number, unexplored: boolean) => (battle: Battle): Battle =>
  ({ ...battle, map: { ...battle.map, rooms: at(battle.map.rooms, index, { unexplored }) } })

export const givingTurn = (combatantId: Id | null) => (battle: Battle): Battle => ({ ...battle, turnOf: combatantId })

/** The most likely next one. Only the server knows who already acted in this round. */
export const nextInOrder = ({ combatants, turnOf }: Battle): Id | null => {
  const at = combatants.findIndex(({ id }) => id === turnOf)
  const waiting = [...combatants.slice(at + 1), ...combatants.slice(0, at + 1)]
  return waiting.find(({ out }) => !out)?.id ?? null
}

/** Pressing the last step again takes it back. */
export const levelAfterPress = (current: number, pressed: number) => (current === pressed ? pressed - 1 : pressed)
