import type { Evening, Scene } from '@/api/contract'
import { enteringScene, learnables, learning, minutesToRead, nextMoment, readInScene, readingUpTo } from './evening'

const scene = (id: string, secrets: string[] = []): Scene => ({
  id, name: id, place: '', mood: 'STREET', atmosphere: null, readAloud: ['One.', 'Two.'], lookCloser: [], notes: [], people: [], secrets, moments: [],
  fight: null, pictureId: null, version: 0,
})
const evening: Evening = {
  id: 'e', sessionId: 's', currentSceneId: 'bar', visited: ['bar'], hour: 0, readUpTo: {}, learned: [], cues: [], log: [], battleId: null,
}
const secrets = [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }]

it('counts reading time in half minutes, and never as nothing', () => {
  expect(minutesToRead([Array(250).fill('word').join(' ')])).toBe(2)
  expect(minutesToRead(['Short.'])).toBe(0.5)
})

it('puts what can come out here first, and leaves it there once learned', () => {
  const here = scene('bar', ['c'])
  const order = (state: Evening) => learnables(secrets, [here], state, here).map(({ secret }) => secret.id)
  expect(order(evening)).toEqual(['c', 'a', 'b'])
  expect(order({ ...evening, learned: ['c'] })).toEqual(['c', 'a', 'b'])
})

it('warns when no scene ahead can reveal a secret', () => {
  const [bar, docks, roof] = [scene('bar', ['a', 'b']), scene('docks', ['a']), scene('roof', ['b'])]
  const visitedDocks = { ...evening, visited: ['bar', 'docks'] }
  const last = learnables(secrets, [bar, docks, roof], visitedDocks, bar).filter(({ lastChance }) => lastChance)
  expect(last.map(({ secret }) => secret.id)).toEqual(['a'])
})

it('offers every moment before repeating one', () => {
  expect(nextMoment(['x', 'y'], [])).toBe('x')
  expect(nextMoment(['x', 'y'], ['x'])).toBe('y')
  expect(nextMoment(['x', 'y'], ['y', 'x'])).toBe('x')
  expect(nextMoment([], [])).toBeUndefined()
})

it('keeps its place when a paragraph was removed meanwhile', () => {
  expect(readInScene(readingUpTo('bar', 5)(evening), scene('bar'))).toBe(2)
})

it('guesses the same state however often it is applied', () => {
  const twice = <T,>(change: (state: T) => T) => (state: T) => change(change(state))
  expect(twice(enteringScene('docks'))(evening).visited).toEqual(['bar', 'docks'])
  expect(twice(learning('a', true))(evening).learned).toEqual(['a'])
  expect(learning('a', false)({ ...evening, learned: ['a'] }).learned).toEqual([])
})
