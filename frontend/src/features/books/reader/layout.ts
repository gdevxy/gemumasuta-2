/** Where every page of a book lies, before any of them is loaded. All of it in pixels of the screen. */

export interface Size { width: number; height: number }
export interface PlacedPage extends Size { page: number; left: number }
export interface Row { top: number; height: number; pages: PlacedPage[] }
export interface Layout extends Size { rows: Row[] }

interface Options {
  count: number
  /** In any unit, as long as it is the same for all. */
  sizeOf: (page: number) => Size
  two: boolean
  room: Size
  zoom: number
}

export const PAD = 12
export const GAP = 14
const WIDEST = 940
const WIDEST_TWO = 1640

/** The first page is the cover and stands alone, so that left and right pages meet as they do on paper. */
export const rowsOf = (count: number, two: boolean): number[][] => {
  const all = Array.from({ length: count }, (_, index) => index + 1)
  if (!two) return all.map((page) => [page])
  return all.filter((page) => page === 1 || page % 2 === 0).map((page) => (page === 1 || page === count ? [page] : [page, page + 1]))
}

export function layoutOf({ count, sizeOf, two, room, zoom }: Options): Layout {
  const rows = rowsOf(count, two)
  const fit = Math.max(1, Math.min(room.width - 2 * PAD, two ? WIDEST_TWO : WIDEST))
  const usual = sizeOf(Math.min(2, count)).width * (two ? 2 : 1)
  const sized = rows.map((pages) => {
    const sizes = pages.map(sizeOf)
    const natural = sizes.reduce((sum, { width }) => sum + width, 0)
    const scale = Math.min(fit / usual, fit / natural) * zoom
    return { pages, sizes: sizes.map(({ width, height }) => ({ width: width * scale, height: height * scale })), width: natural * scale }
  })
  const width = Math.max(room.width, ...sized.map((row) => row.width + 2 * PAD))
  let top = PAD
  const placed = sized.map(({ pages, sizes, width: taken }): Row => {
    let left = (width - taken) / 2
    const row: Row = {
      top,
      height: Math.max(...sizes.map(({ height }) => height)),
      pages: pages.map((page, index) => {
        const size = sizes[index] ?? { width: 0, height: 0 }
        const one = { page, left, ...size }
        left += size.width
        return one
      }),
    }
    top += row.height + GAP
    return row
  })
  return { rows: placed, width, height: top - GAP + PAD }
}

/** The row at this height, or the one below when it is a gap. */
export function rowAt({ rows }: Layout, y: number): number {
  let [low, high] = [0, rows.length - 1]
  while (low < high) {
    const middle = (low + high) >> 1
    const row = rows[middle]
    if (row && row.top + row.height < y) low = middle + 1
    else high = middle
  }
  return Math.max(0, low)
}

/** A spot on a page, in parts of it, and where on the screen it should be. */
export interface Anchor { page: number; x: number; y: number; atX: number; atY: number }
export interface Scroll { left: number; top: number }

export function anchorAt(layout: Layout, scroll: Scroll, atX: number, atY: number): Anchor {
  const row = layout.rows[rowAt(layout, scroll.top + atY)]
  const x = scroll.left + atX
  const spot = row?.pages.find((page) => x < page.left + page.width) ?? row?.pages.at(-1)
  if (!row || !spot) return { page: 1, x: 0, y: 0, atX, atY }
  return { page: spot.page, x: (x - spot.left) / spot.width, y: (scroll.top + atY - row.top) / spot.height, atX, atY }
}

export function scrollFor(layout: Layout, { page, x, y, atX, atY }: Anchor): Scroll {
  const row = layout.rows.find(({ pages }) => pages.some((one) => one.page === page))
  const spot = row?.pages.find((one) => one.page === page)
  if (!row || !spot) return { left: 0, top: 0 }
  return { left: Math.max(0, spot.left + x * spot.width - atX), top: Math.max(0, row.top + y * spot.height - atY) }
}

const STEPS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4]
export const SMALLEST = STEPS[0] ?? 1
export const LARGEST = STEPS.at(-1) ?? 1

export const nextZoom = (zoom: number, direction: 1 | -1) =>
  (direction > 0 ? STEPS.find((step) => step > zoom + 0.01) : STEPS.findLast((step) => step < zoom - 0.01)) ?? zoom

export const withinZoom = (zoom: number) => Math.min(LARGEST, Math.max(SMALLEST, zoom))
