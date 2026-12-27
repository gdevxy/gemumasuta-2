import type { Cue, Evening, Find } from '@/api/contract'
import { answeredBefore, keepingFind, leftIn, searchFor } from './evening'

const find = (id: string, kept = false): Find => ({ id, name: id, amount: '1', about: '', page: null, kept })
const cue = (id: string, prompt: string, finds?: Find[]): Cue => ({ id, prompt, sceneId: 'bar', kept: false, read: '', lines: [], note: '', ...(finds && { finds }) })
const evening = { cues: [cue('body', 'Who is it?', [find('coin'), find('key')]), cue('older', 'Before finds')] } as Evening

test('taking one thing leaves the others where they are', () => {
  const [body] = keepingFind('body', 'coin')(evening).cues
  expect(body && leftIn(body).map(({ id }) => id)).toEqual(['key'])
})

test('words from an older server have nothing to take', () => {
  const older = cue('older', 'Before finds')
  expect(leftIn(older)).toEqual([])
  expect(keepingFind('older', 'coin')({ ...evening, cues: [older] }).cues[0]?.finds).toBeUndefined()
})

test('a question about the fallen names all of them', () => {
  expect(searchFor(['Sarge'])).toBe('What do they find on Sarge?')
  expect(searchFor(['Sarge', 'Crossword'])).toBe('What do they find on Sarge and Crossword?')
  expect(searchFor(['Sarge', 'Crossword', 'New boy'])).toBe('What do they find on Sarge, Crossword and New boy?')
})

test('the same question in the same scene was answered before', () => {
  expect(answeredBefore(evening.cues, 'bar', 'Who is it?')?.id).toBe('body')
  expect(answeredBefore(evening.cues, 'street', 'Who is it?')).toBeUndefined()
})
