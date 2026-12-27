import { coverOf, type Size } from './cover'

const PHOTO = { width: 2400, height: 1350 }

const spotOf = (page: Size, x: number, y: number, objectPosition?: string) => {
  const { step, left, top } = coverOf(page, PHOTO, objectPosition)
  return [x * step + left, y * step + top].map(Math.round)
}

it('shows all of a picture of the same shape', () => {
  expect(spotOf({ width: 1600, height: 900 }, 0, 0)).toEqual([0, 0])
  expect(spotOf({ width: 1600, height: 900 }, 1600, 900)).toEqual([1000, 563])
})

it.each([
  { name: 'phone', page: { width: 390, height: 844 } },
  { name: 'desktop', page: { width: 1440, height: 900 } },
  { name: 'wide screen', page: { width: 2560, height: 900 } },
])('keeps the middle of the picture in the middle of a $name', ({ page }) => {
  expect(spotOf(page, page.width / 2, page.height / 2)).toEqual([500, 281])
})

it('cuts the sides off on a tall page, and top and bottom on a wide one', () => {
  const [left = 0, top] = spotOf({ width: 390, height: 844 }, 0, 0)
  expect(left).toBeGreaterThan(300)
  expect(top).toBe(0)
  const [edge, above = 0] = spotOf({ width: 2560, height: 900 }, 0, 0)
  expect(edge).toBe(0)
  expect(above).toBeGreaterThan(80)
})

it('follows a picture that is not centred', () => {
  expect(spotOf({ width: 390, height: 844 }, 0, 0, '0% 50%')).toEqual([0, 0])
  expect(spotOf({ width: 390, height: 844 }, 390, 0, '100% 50%')).toEqual([1000, 0])
})
