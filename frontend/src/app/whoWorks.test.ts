import type { AiProvider } from '@/api/contract'
import { whoIsConnected, whoWorks } from './whoWorks'

const PROVIDERS = [{ provider: 'GEMINI' as const, name: 'Gemini', keyEnding: '4f2a' }, { provider: 'OPENAI' as const, name: 'OpenAI', keyEnding: '77aa' }]

test.each<[AiProvider | null, AiProvider | null, string]>([
  ['GEMINI', 'GEMINI', 'Paints and writes with Gemini'],
  ['OPENAI', 'GEMINI', 'Paints with OpenAI, writes with Gemini'],
  [null, null, 'Nothing paints or writes yet'],
])('%s paints and %s writes', (painting, writing, words) => {
  expect(whoWorks({ providers: PROVIDERS, painting, writing })).toBe(words)
})

const connection = (assistant: string) => ({ id: assistant, assistant, host: 'claude.ai', since: '', lastUsed: '' })

test.each([
  [[], 'No assistant connected'],
  [['Claude'], 'Connected to Claude'],
  [['ChatGPT', 'Claude', 'OpenCode'], 'Connected to ChatGPT and 2 more'],
])('with %j connected it says so', (assistants, words) => {
  expect(whoIsConnected(assistants.map(connection))).toBe(words)
})
