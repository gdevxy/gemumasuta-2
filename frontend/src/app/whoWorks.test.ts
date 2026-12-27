import type { AiProvider } from '@/api/contract'
import { whoWorks } from './whoWorks'

const PROVIDERS = [{ provider: 'GEMINI' as const, name: 'Gemini', keyEnding: '4f2a' }, { provider: 'OPENAI' as const, name: 'OpenAI', keyEnding: '77aa' }]

test.each<[AiProvider | null, AiProvider | null, string]>([
  ['GEMINI', 'GEMINI', 'Paints and writes with Gemini'],
  ['OPENAI', 'GEMINI', 'Paints with OpenAI, writes with Gemini'],
  [null, null, 'Nothing paints or writes yet'],
])('%s paints and %s writes', (painting, writing, words) => {
  expect(whoWorks({ providers: PROVIDERS, painting, writing })).toBe(words)
})
