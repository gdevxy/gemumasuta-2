import { dayOf } from './days'

const now = new Date(2026, 2, 1, 0, 30)

test('a_time_on_the_same_day_is_today', () => {
  expect(dayOf(new Date(2026, 2, 1, 0, 1).toISOString(), now)).toBe('today')
})

test('a_time_late_the_evening_before_is_yesterday_across_a_month', () => {
  expect(dayOf(new Date(2026, 1, 28, 23, 59).toISOString(), now)).toBe('yesterday')
})

test('anything_older_is_written_as_a_date', () => {
  expect(dayOf(new Date(2026, 1, 27, 12).toISOString(), now)).toBe('27 February 2026')
})
