import { initialsOf } from './tokens'

it.each([['Old Nine', 'ON'], ['Ada-R-LLO-1', 'AR'], ['Vesper', 'V'], ['Dr. Venn', 'V'], ['The Thursday crew', 'TC']])('shortens %s to %s', (name, initials) => {
  expect(initialsOf(name)).toBe(initials)
})
