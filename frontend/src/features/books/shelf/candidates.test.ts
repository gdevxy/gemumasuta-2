import { looksFamiliar, problemWith, roomLeft } from './candidates'

const file = (content: string, size?: number) => {
  const made = new File([content], 'book.pdf')
  if (size !== undefined) Object.defineProperty(made, 'size', { value: size })
  return made
}

test('a PDF is fine, also with a little noise before it', async () => {
  expect(await problemWith(file('%PDF-1.7 pages'))).toBeNull()
  expect(await problemWith(file('\n\n%PDF-1.7 pages'))).toBeNull()
})

test('what can never be a book is told before anything is sent', async () => {
  expect(await problemWith(file('a picture'))).toBe('This is not a PDF.')
  expect(await problemWith(file(''))).toBe('This file is empty.')
  expect(await problemWith(file('%PDF-1.7', 301 * 1024 * 1024))).toMatch(/300 MB/)
})

test('a book with the same name in the same game looks familiar', () => {
  const books = [{ title: 'The Lantern Road', game: 'shadowrun-6e' as const }]
  const words = { title: 'the lantern road ', kind: 'RULES' as const, language: null }
  expect(looksFamiliar({ ...words, game: 'shadowrun-6e' }, books)).toBe(true)
  expect(looksFamiliar({ ...words, game: 'draw-steel' }, books)).toBe(false)
})

test('books on their way take their place already', () => {
  expect(roomLeft(40, 36, 2)).toBe(2)
  expect(roomLeft(40, 40, 1)).toBe(0)
})
