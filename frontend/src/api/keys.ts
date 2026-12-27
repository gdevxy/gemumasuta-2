import type { Id } from './contract'

export const keys = {
  me: ['me'] as const,
  signInOptions: ['sign-in-options'] as const,
  games: ['games'] as const,
  samples: ['samples'] as const,
  assistant: ['assistant'] as const,
  ai: ['ai'] as const,
  connections: ['connections'] as const,
  connectionQuestion: (state: string) => ['connection-question', state] as const,
  campaigns: ['campaigns'] as const,
  world: (campaignId: Id) => ['world', campaignId] as const,
  sessions: (campaignId: Id) => ['sessions', campaignId] as const,
  session: (sessionId: Id) => ['session', sessionId] as const,
  evening: (sessionId: Id) => ['evening', sessionId] as const,
  battle: (battleId: Id) => ['battle', battleId] as const,
  suggestions: ['suggestions'] as const,
  suggestion: (id: Id) => ['suggestion', id] as const,
  combatProfile: (game: string, sheet: Record<string, string>) => ['combat-profile', game, sheet] as const,
}
