import type { Battle, Combatant } from '@/api/contract'
import { damaging, halfOf, hurting, inSquads, levelAfterPress, nameOfNewcomer, nameOfSquad, nextInOrder, opponentsOf } from './battle'

const fighter = (id: string, out = false): Combatant => ({
  id, name: id, personId: null, side: 'PLAYERS', x: 0, y: 0, hidden: false, initiative: null, profile: null, attacks: [], damage: {}, out, condition: 'UNHURT', space: 1, marks: [], hadTheirTurn: false,
})
const battle = (turnOf: string | null, ...combatants: Combatant[]): Battle => ({
  id: 'b', eveningId: 'e', sceneId: 's', tableCode: 'c', round: 1, turnOf, map: { width: 1, height: 1, ground: 'TILE', pieces: [], rooms: [], pictureId: null }, combatants, nextSide: null, pool: 0, areas: [], undo: null,
})

it('gives the turn to the next one still standing, and starts over at the end', () => {
  expect(nextInOrder(battle(null, fighter('a'), fighter('b')))).toBe('a')
  expect(nextInOrder(battle('a', fighter('a'), fighter('b', true), fighter('c')))).toBe('c')
  expect(nextInOrder(battle('c', fighter('a'), fighter('c')))).toBe('a')
  expect(nextInOrder(battle('a', fighter('a', true)))).toBeNull()
})

it('takes the last damage step back when it is pressed again', () => {
  expect(levelAfterPress(0, 3)).toBe(3)
  expect(levelAfterPress(3, 3)).toBe(2)
  expect(levelAfterPress(3, 1)).toBe(1)
})

it('changes one track of one combatant', () => {
  const hurt = damaging('a', 'stun', 2)(battle(null, { ...fighter('a'), damage: { physical: 1 } }, fighter('b')))
  expect(hurt.combatants.map(({ damage }) => damage)).toEqual([{ physical: 1, stun: 2 }, {}])
})

const reaver = (number: number, out = false): Combatant => ({
  ...fighter(`r${number}`, out), name: `Reaver ${number}`, personId: 'reavers', side: 'FOES',
  profile: { tracks: [{ key: 'stamina', label: 'Stamina', levels: [], outAt: 4, badlyHurtAt: 4 }], initiative: null, numbers: [], space: 1, squad: true },
})

it('lists a squad once, where its first member stands', () => {
  const squads = inSquads([fighter('a'), reaver(1), fighter('b'), reaver(2)])
  expect(squads.map((squad) => squad.map(({ id }) => id))).toEqual([['a'], ['r1', 'r2'], ['b']])
  expect(nameOfSquad([reaver(1), reaver(2)])).toBe('Reaver')
  expect(nameOfSquad([reaver(1), { ...reaver(2), name: 'Hob' }])).toBe('Squad')
})

it('counts an ally among the players, and a turncoat out of the squad', () => {
  const friend: Combatant = { ...reaver(1), side: 'PLAYERS' }
  const fight = battle(null, fighter('ana'), friend, reaver(2))
  expect(opponentsOf(friend, fight).map(({ id }) => id)).toEqual(['r2'])
  expect(inSquads(fight.combatants)).toHaveLength(3)
})

it('never counts damage beyond the end, nor healing beyond the start', () => {
  const [hurt, whole] = hurting('stamina', [{ combatantId: 'r1', amount: 9 }, { combatantId: 'r2', amount: -3 }])(battle(null, reaver(1), reaver(2))).combatants
  expect(hurt?.damage).toEqual({ stamina: 4 })
  expect(whole?.damage).toEqual({ stamina: 0 })
  expect(halfOf(7)).toBe(3)
})

it('never gives a newcomer a name that is in use', () => {
  const ghoul = { id: 'ghoul', name: 'Ghoul', group: true }
  const left = [2, 3].map((number) => ({ ...fighter(`g${number}`), personId: 'ghoul', name: `Ghoul ${number}` }))
  expect(nameOfNewcomer(ghoul, left)).toBe('Ghoul 4')
  expect(nameOfNewcomer({ ...ghoul, group: false }, [])).toBe('Ghoul')
})
