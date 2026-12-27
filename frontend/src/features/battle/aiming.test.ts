import type { AreaKind, Battle, Combatant } from '@/api/contract'
import { SQUARE, squaresOf } from '@/battleground'
import { aimAgain, aimAt, caughtBy, isStillThere, nudge, placeOf, resize, startAim } from './aiming'

const fighter = (id: string, x: number, y: number, space = 1): Combatant => ({
  id, name: id, personId: id, side: 'FOES', x, y, hidden: false, initiative: null, profile: null, attacks: [], damage: {}, out: false, condition: 'UNHURT', space, marks: [], hadTheirTurn: false,
})
const battle = (...combatants: Combatant[]): Battle => ({
  id: 'b', eveningId: 'e', sceneId: 's', tableCode: 'c', round: 1, turnOf: null, map: { width: 20, height: 20, ground: 'TILE', pieces: [], rooms: [], pictureId: null },
  combatants, nextSide: null, pool: 0, areas: [], undo: null,
})
const kind = (shape: AreaKind['shape'], size: number): AreaKind => ({ name: shape, shape, size, width: 1 })
const at = (x: number, y: number) => ({ x: x * SQUARE, y: y * SQUARE })
const names = (caught: Combatant[]) => caught.map(({ id }) => id)

it('lays a circle on the nearest corner and catches those within its radius', () => {
  const fight = battle(fighter('near', 9, 9), fighter('edge', 13, 10), fighter('far', 14, 10))
  const aim = aimAt(startAim(kind('CIRCLE', 4), fight, null), at(10.3, 9.8), fight)
  expect(placeOf(aim, fight)).toMatchObject({ x: 10, y: 10 })
  expect(names(caughtBy(aim, fight))).toEqual(['near', 'edge'])
})

it('turns a cone towards the pointer and spares whoever breathes it', () => {
  const fight = battle(fighter('dragon', 4, 4, 3), fighter('ahead', 9, 5), fighter('behind', 2, 5), fighter('aside', 7, 8))
  const aim = aimAt(startAim(kind('CONE', 6), fight, 'dragon'), at(15, 5.5), fight)
  expect(aim.angle).toBe(0)
  expect(names(caughtBy(aim, fight))).toEqual(['ahead'])
})

it('reaches the same distance around everybody, whatever their size', () => {
  const fight = battle(fighter('ogre', 5, 5, 2), fighter('beside', 9, 5), fighter('out of reach', 10, 5))
  const aim = startAim(kind('AROUND', 3), fight, 'ogre')
  expect(placeOf(aim, fight)).toMatchObject({ shape: 'SQUARE', x: 2, y: 2, size: 8 })
  expect(names(caughtBy(aim, fight))).toEqual(['beside'])
})

it('hits a line of squares, also on the diagonal', () => {
  const fight = battle(fighter('caster', 0, 0), fighter('first', 1, 1), fighter('last', 7, 7), fighter('beyond', 8, 8), fighter('beside', 3, 2))
  const aim = aimAt(startAim(kind('LINE', 10), fight, 'caster'), at(10, 10), fight)
  expect(aim.angle).toBe(45)
  expect(names(caughtBy(aim, fight))).toEqual(['first', 'last'])
})

it('goes on to the next person, turns or moves with the arrow keys', () => {
  const fight = battle(fighter('a', 1, 1), fighter('b', 5, 5))
  const right = { x: 1, y: 0 }
  expect(nudge(startAim(kind('AROUND', 1), fight, 'b'), right, fight).from).toBe('a')
  expect(nudge(startAim(kind('CONE', 3), fight, 'a'), right, fight).angle).toBe(15)
  expect(nudge(startAim(kind('CIRCLE', 3), fight, null), right, fight).x).toBe(11)
})

it('grows a square around its middle', () => {
  const fight = battle(fighter('a', 1, 1))
  const aim = startAim(kind('SQUARE', 3), fight, null)
  expect(resize(aim, 5)).toMatchObject({ size: 5, x: aim.x - 1, y: aim.y - 1 })
})

it.each([1, 2, 3, 4])('sends a line along the grid from somebody %i squares wide', (space) => {
  const fight = battle(fighter('sender', 8, 8, space))
  for (const angle of [0, 90, 180, 270]) {
    for (const width of [1, 2]) {
      const line = placeOf({ ...startAim({ ...kind('LINE', 5), width }, fight, 'sender'), angle }, fight)
      expect(squaresOf(fight.map, line)).toHaveLength(5 * width)
    }
  }
})

it('has nothing left to aim when the area or its sender is gone', () => {
  const fight = battle(fighter('a', 1, 1))
  const fog = { id: 'fog', name: 'Fog', shape: 'CIRCLE', x: 5, y: 5, size: 2, width: 1, angle: 0 } as const
  expect(isStillThere(aimAgain(fog), { ...fight, areas: [fog] })).toBe(true)
  expect(isStillThere(aimAgain(fog), fight)).toBe(false)
  expect(isStillThere(startAim(kind('CONE', 3), fight, 'a'), battle(fighter('b', 1, 1)))).toBe(false)
})
