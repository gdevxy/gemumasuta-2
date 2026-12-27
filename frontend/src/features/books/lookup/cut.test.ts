import { cleanCut } from './cut'

const span = (top: number, bottom: number) => ({ top, bottom })

test('a long answer is cut below the last part that is there as a whole', () => {
  expect(cleanCut([span(0, 100), span(110, 200), span(210, 330)], 300)).toBe(200)
})

test('what stands beside it is not cut through either', () => {
  expect(cleanCut([span(0, 90), span(100, 180), span(190, 270), span(100, 210), span(220, 340)], 300)).toBe(null)
  expect(cleanCut([span(0, 160), span(170, 260), span(0, 180), span(190, 250)], 300)).toBe(260)
})

test('a cut that would leave almost nothing is no cut', () => {
  expect(cleanCut([span(0, 60), span(70, 500)], 300)).toBe(null)
})
