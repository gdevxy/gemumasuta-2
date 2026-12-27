import { brandOfAssistant, brandOfHost } from './assistants'

test.each([
  ['Claude', 'claude.ai', 'claude'],
  ['ChatGPT', 'chatgpt.com', 'openai'],
  ['Claude Code (gemumasuta)', 'localhost', 'claude-code'],
  ['OpenCode', '127.0.0.1', undefined],
])('%s at %s is shown as %s', (assistant, host, brand) => {
  expect(brandOfAssistant({ assistant, host })).toBe(brand)
})

test('a name alone earns no mark', () => {
  expect(brandOfAssistant({ assistant: 'Claude', host: 'claude.ai.example.org' })).toBeUndefined()
  expect(brandOfAssistant({ assistant: 'Claude Code', host: 'example.org' })).toBeUndefined()
  expect(brandOfHost('localhost')).toBeUndefined()
})
