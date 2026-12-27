import type { Chapter } from '@/api/contract'
import { chaptersAt, numberingOf } from './numbering'

const chapter = (title: string, page: number, printed: string | null, chapters: Chapter[] = []): Chapter => ({ title, page, printed, chapters })

const contents = [chapter('Lamps', 5, '3', [chapter('Oil', 7, '5')]), chapter('Doors', 12, '10'), chapter('Maps', 20, '16')]

test('the numbers on the paper follow from the headings', () => {
  const { printedOn, pageOf } = numberingOf(24, null, contents)
  expect(printedOn(6)).toBe('4')
  expect(printedOn(3)).toBe('1')
  expect(printedOn(2)).toBeNull()
  expect(pageOf('5')).toBe(7)
})

test('where the numbers jump between two headings, nothing is claimed', () => {
  const { printedOn, pageOf } = numberingOf(24, null, contents)
  expect(printedOn(15)).toBeNull()
  expect(printedOn(21)).toBe('17')
  expect(pageOf('24')).toBe(24)
})

test('the labels in the file win, also when they are letters', () => {
  const { printedOn, pageOf } = numberingOf(4, ['i', 'ii', '1', '2'], contents)
  expect(printedOn(2)).toBe('ii')
  expect(pageOf(' II ')).toBe(2)
  expect(pageOf('1')).toBe(3)
})

test('labels that only count the pages tell nothing', () => {
  expect(numberingOf(3, ['1', '2', '3'], []).printedOn(2)).toBeNull()
})

test('a page without a number is not called like one that has it', () => {
  const { nameOf } = numberingOf(24, null, contents)
  expect([1, 2, 4].map(nameOf)).toEqual(['Cover', 'Sheet 2', 'Page 2'])
  expect(numberingOf(24, null, []).nameOf(2)).toBe('Page 2')
})

test('a page that does not exist is nowhere', () => {
  const { pageOf } = numberingOf(24, null, [])
  expect(pageOf('25')).toBeNull()
  expect(pageOf('0')).toBeNull()
  expect(pageOf('')).toBeNull()
  expect(pageOf('lamp')).toBeNull()
})

test('a page knows the chapters around it', () => {
  expect(chaptersAt(contents, 8).map(({ title }) => title)).toEqual(['Lamps', 'Oil'])
  expect(chaptersAt(contents, 1)).toEqual([])
})
