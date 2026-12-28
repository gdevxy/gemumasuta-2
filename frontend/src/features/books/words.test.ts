import { roomText } from './words'

const MB = 1024 * 1024
const GB = 1024 * MB

test('how full a shelf is', () => {
  expect(roomText(1.25 * GB, 2 * GB)).toBe('1.2 GB of 2 GB used')
  expect(roomText(120 * MB, 2 * GB)).toBe('120 MB of 2 GB used')
  expect(roomText(0, 2 * GB)).toBe('0 MB of 2 GB used')
})

test('a shelf with room left never reads as full', () => {
  expect(roomText(2 * GB - MB, 2 * GB)).toBe('1.9 GB of 2 GB used')
})
