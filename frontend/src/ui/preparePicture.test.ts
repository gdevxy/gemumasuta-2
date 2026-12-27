import { cutFor, sizeFor } from './preparePicture'

it('keeps the middle of a picture that is too wide or too high', () => {
  expect(cutFor({ width: 3000, height: 1000 }, { width: 20, height: 10 })).toEqual({ x: 500, y: 0, w: 2000, h: 1000 })
  expect(cutFor({ width: 1000, height: 1000 }, { width: 20, height: 10 })).toEqual({ x: 0, y: 250, w: 1000, h: 500 })
})

it.each([{ width: 1000, height: 4000 }, { width: 4000, height: 1000 }])('without proportions nothing is cut from $width by $height', (picture) => {
  expect(cutFor(picture)).toEqual({ x: 0, y: 0, w: picture.width, h: picture.height })
})

it('makes a large picture smaller without stretching it, and leaves a small one alone', () => {
  expect(sizeFor({ w: 1000, h: 4000 })).toEqual({ width: 600, height: 2400 })
  expect(sizeFor({ w: 4000, h: 1000 })).toEqual({ width: 2400, height: 600 })
  expect(sizeFor({ w: 300, h: 400 })).toEqual({ width: 300, height: 400 })
})

it('leaves something of a picture that is as thin as a thread', () => {
  expect(sizeFor({ w: 10_000, h: 1 })).toEqual({ width: 2400, height: 1 })
})
