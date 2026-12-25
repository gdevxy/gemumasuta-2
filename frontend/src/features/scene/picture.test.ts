import { cutFor } from './picture'

it('keeps the middle of a picture that is too wide or too high', () => {
  expect(cutFor({ width: 3000, height: 1000 }, { width: 20, height: 10 })).toEqual({ x: 500, y: 0, w: 2000, h: 1000 })
  expect(cutFor({ width: 1000, height: 1000 }, { width: 20, height: 10 })).toEqual({ x: 0, y: 250, w: 1000, h: 500 })
})
