import { anchorAt, GAP, layoutOf, nextZoom, PAD, rowAt, rowsOf, scrollFor } from './layout'

const paper = { width: 500, height: 700 }
const room = { width: 524, height: 800 }
const plain = { count: 10, sizeOf: () => paper, two: false, room, zoom: 1 }

test('two pages lie as they do on paper, with the cover alone', () => {
  expect(rowsOf(6, true)).toEqual([[1], [2, 3], [4, 5], [6]])
  expect(rowsOf(5, true)).toEqual([[1], [2, 3], [4, 5]])
  expect(rowsOf(1, true)).toEqual([[1]])
})

test('a page takes the width there is', () => {
  const { rows, height } = layoutOf(plain)
  expect(rows[1]).toEqual({ top: PAD + 700 + GAP, height: 700, pages: [{ page: 2, left: PAD, ...paper }] })
  expect(height).toBe(2 * PAD + 10 * 700 + 9 * GAP)
})

test('a page does not grow without end on a wide screen', () => {
  const [, row] = layoutOf({ ...plain, room: { width: 2400, height: 1200 } }).rows
  expect(row?.pages[0]?.width).toBe(940)
  expect(row?.pages[0]?.left).toBe((2400 - 940) / 2)
})

test('a map that is wider than the other pages is made to fit', () => {
  const { rows } = layoutOf({ ...plain, sizeOf: (page) => (page === 5 ? { width: 1000, height: 700 } : paper) })
  expect(rows[4]?.pages[0]).toMatchObject({ width: 500, height: 350, left: PAD })
})

test('the row under a spot is found, also in a gap and beyond the end', () => {
  const layout = layoutOf(plain)
  expect(rowAt(layout, 0)).toBe(0)
  expect(rowAt(layout, PAD + 700 + 3)).toBe(1)
  expect(rowAt(layout, 1_000_000)).toBe(9)
})

test('what is being read stays where it is when pages above turn out to be taller', () => {
  const before = layoutOf(plain)
  const anchor = anchorAt(before, { left: 0, top: 3000 }, 262, 200)
  const after = layoutOf({ ...plain, sizeOf: (page) => (page < 3 ? { width: 500, height: 900 } : paper) })
  expect(scrollFor(before, anchor).top).toBeCloseTo(3000)
  expect(scrollFor(after, anchor).top).toBeCloseTo(3400)
})

test('zooming keeps the spot under the finger', () => {
  const before = layoutOf(plain)
  const anchor = anchorAt(before, { left: 0, top: 1000 }, 100, 300)
  const after = layoutOf({ ...plain, zoom: 2 })
  const scroll = scrollFor(after, anchor)
  expect(anchorAt(after, scroll, 100, 300)).toMatchObject({ page: anchor.page, x: expect.closeTo(anchor.x) as number, y: expect.closeTo(anchor.y) as number })
})

test('zooming goes in steps and ends', () => {
  expect(nextZoom(1, 1)).toBe(1.25)
  expect(nextZoom(1.1, -1)).toBe(1)
  expect(nextZoom(4, 1)).toBe(4)
})
