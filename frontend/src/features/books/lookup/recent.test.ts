import { forgetWhatWasLookedUp } from '../remembered'
import { recentIn, rememberIn, withNewest } from './recent'

beforeEach(() => localStorage.clear())

test('what was looked up last comes first, and only once', () => {
  expect(withNewest(['lamps', 'Oil'], 'oil')).toEqual(['oil', 'lamps'])
})

test('older ones make room', () => {
  expect(withNewest(['1', '2', '3', '4', '5', '6'], '7')).toEqual(['7', '1', '2', '3', '4', '5'])
})

test('nothing is left for whoever comes next', () => {
  rememberIn('draw-steel', 'bridge')
  forgetWhatWasLookedUp()
  expect(recentIn('draw-steel')).toEqual([])
})

test('every game remembers its own', () => {
  rememberIn('draw-steel', 'bridge')
  expect(recentIn('draw-steel')).toEqual(['bridge'])
  expect(recentIn('paranoia-perfect')).toEqual([])
})
