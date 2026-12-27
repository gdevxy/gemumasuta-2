import type { Passage } from '@/api/contract'
import { placesOf } from './places'
import { placeName } from './words'

const found = (page: number, change: Partial<Passage> = {}): Passage => ({
  id: `${page}`, bookId: 'b', book: 'Kettles', page, printed: String(page - 2), kind: 'CREATURE', heading: 'Lamp eater', path: ['Those you meet'], words: [], ...change,
})

test('a creature over several pages is one place, opened where the words were found best', () => {
  const places = placesOf([found(6), found(20, { heading: 'Net mother' }), found(5), found(7)])
  expect(places.map(({ heading, page }) => [heading, page])).toEqual([['Lamp eater', 6], ['Net mother', 20]])
  expect(places.map(placeName)).toEqual(['Pages 3-5', 'Page 18'])
})

test.each([
  ['another book', { bookId: 'c' }],
  ['another part of the book', { path: ['The road in winter'] }],
  ['another kind', { kind: 'TEXT' }],
  ['a page further away', { page: 9 }],
] as const)('%s is a place of its own', (_, change) => {
  expect(placesOf([found(5), found(6, change as Partial<Passage>)])).toHaveLength(2)
})

test('a heading alone gives way to what stands below it on the same page', () => {
  const heading = found(5, { id: 'heading', kind: 'TEXT', heading: 'Those you meet', path: [] })
  expect(placesOf([heading, found(5)]).map(({ heading: name }) => name)).toEqual(['Lamp eater'])
  expect(placesOf([heading, found(9)])).toHaveLength(2)
  expect(placesOf([{ ...heading, words: [{ text: 'They are many.', hit: false }] }, found(5)])).toHaveLength(2)
})
