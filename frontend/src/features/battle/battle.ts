import type { Battle, Blow, Combatant, Id, Person, PieceState, Side } from '@/api/contract'

/** A number nobody of the same kind has had in this fight. */
export const nameOfNewcomer = ({ id, name, group }: Pick<Person, 'id' | 'name' | 'group'>, combatants: Combatant[]) => {
  const twins = combatants.filter(({ personId }) => personId === id)
  const highest = Math.max(twins.length, ...twins.map((twin) => Number(/\d+$/.exec(twin.name)?.[0] ?? 0)))
  return group || twins.length > 0 ? `${name} ${highest + 1}` : name
}

export const isPlayer = ({ personId }: Combatant) => personId === null

/** Somebody of the story who fights alongside the players. */
export const isAlly = (combatant: Combatant) => !isPlayer(combatant) && combatant.side === 'PLAYERS'

export const opponentsOf = (combatant: Combatant, { combatants }: Battle) =>
  combatant.out ? [] : combatants.filter((other) => other.side !== combatant.side && !other.out)

const changing = (combatantId: Id, change: (combatant: Combatant) => Partial<Combatant>) => (battle: Battle): Battle => ({
  ...battle,
  combatants: battle.combatants.map((one) => (one.id === combatantId ? { ...one, ...change(one) } : one)),
})

export const moving = (combatantId: Id, x: number, y: number) => changing(combatantId, () => ({ x, y }))
export const scoring = (combatantId: Id, initiative: number) => changing(combatantId, () => ({ initiative }))
export const puttingOut = (combatantId: Id, out: boolean) => changing(combatantId, () => ({ out }))
export const hiding = (combatantId: Id, hidden: boolean) => changing(combatantId, () => ({ hidden }))
export const takingSide = (combatantId: Id, side: Side) => changing(combatantId, () => ({ side }))
export const damaging = (combatantId: Id, track: string, level: number) =>
  changing(combatantId, ({ damage }) => ({ damage: { ...damage, [track]: level } }))
const at = <T>(items: T[], index: number, change: Partial<T>) => items.map((item, position) => (position === index ? { ...item, ...change } : item))

export const changingThing = (index: number, state: PieceState | null) => (battle: Battle): Battle =>
  ({ ...battle, map: { ...battle.map, pieces: at(battle.map.pieces, index, { state }) } })

export const unexploring = (index: number, unexplored: boolean) => (battle: Battle): Battle =>
  ({ ...battle, map: { ...battle.map, rooms: at(battle.map.rooms, index, { unexplored }) } })

export const givingTurn = (combatantId: Id | null) => (battle: Battle): Battle => ({ ...battle, turnOf: combatantId })

export const spending = (pool: number) => (battle: Battle): Battle => ({ ...battle, pool })

/** Only pools of points are counted here. What a blow does to levels is for the rules. */
export const hurting = (track: string, blows: Blow[]) => (battle: Battle): Battle =>
  blows.reduce((state, { combatantId, amount }) => changing(combatantId, ({ damage, profile }) => {
    const most = profile?.tracks.find(({ key }) => key === track)?.outAt ?? Infinity
    return { damage: { ...damage, [track]: Math.max(0, Math.min(most, (damage[track] ?? 0) + amount)) } }
  })(state), battle)

export const marking = (combatantId: Id, condition: string, on: boolean) =>
  changing(combatantId, ({ marks }) => ({ marks: on ? [...marks.filter((mark) => mark !== condition), condition] : marks.filter((mark) => mark !== condition) }))

export const lifting = (areaId: Id) => (battle: Battle): Battle => ({ ...battle, areas: battle.areas.filter(({ id }) => id !== areaId) })

export const leaving = (combatantId: Id) => (battle: Battle): Battle => ({ ...battle, combatants: battle.combatants.filter(({ id }) => id !== combatantId) })

const isSquad = ([first]: Combatant[], another: Combatant) => another.profile?.squad === true && first?.personId === another.personId && first.side === another.side

/** Everybody who acts in the same turn, in the order of the fight. */
export const inSquads = (combatants: Combatant[]) => combatants.reduce<Combatant[][]>((squads, combatant) => {
  const own = squads.find((squad) => isSquad(squad, combatant))
  return own ? squads.map((squad) => (squad === own ? [...squad, combatant] : squad)) : [...squads, [combatant]]
}, [])

/** What all of them are called: "Reaver 1" and "Reaver 2" are Reaver. */
export const nameOfSquad = (squad: Combatant[]) => {
  const names = new Set(squad.map(({ name }) => name.replace(/\s\d+$/, '')))
  const [name = ''] = names
  return names.size === 1 ? name : 'Squad'
}

/** A track without levels is a number that runs down to nothing. */
export const isPool = ({ levels }: { levels: string[] }) => levels.length === 0

export const halfOf = (amount: number) => Math.floor(amount / 2)

/** The most likely next one. Only the server knows who already acted in this round. */
export const nextInOrder = ({ combatants, turnOf }: Battle): Id | null => {
  const at = combatants.findIndex(({ id }) => id === turnOf)
  const waiting = [...combatants.slice(at + 1), ...combatants.slice(0, at + 1)]
  return waiting.find(({ out }) => !out)?.id ?? null
}

/** Pressing the last step again takes it back. */
export const levelAfterPress = (current: number, pressed: number) => (current === pressed ? pressed - 1 : pressed)
