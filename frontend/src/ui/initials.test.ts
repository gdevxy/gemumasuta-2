import { initials } from './initials'

it.each([
  ['Old Nine', 'ON'], ['Ada-R-LLO-1', 'AR'], ['Vesper', 'VE'], ['Dr. Venn', 'VE'], ['The Thursday crew', 'TC'],
  ['Unit 9', 'U9'], ['Dock guard 12', 'D12'], ['', '?'],
])('shortens "%s" to %s', (name, short) => {
  expect(initials(name)).toBe(short)
})
