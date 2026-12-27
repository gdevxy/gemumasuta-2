import type { AiSources, Connection } from '@/api/contract'

/** Says in one line who paints and who writes. */
export function whoWorks({ providers, painting, writing }: AiSources): string {
  const nameOf = (chosen: AiSources['painting']) => providers.find(({ provider }) => provider === chosen)?.name
  const [painter, writer] = [nameOf(painting), nameOf(writing)]
  if (!painter || !writer) return 'Nothing paints or writes yet'
  return painter === writer ? `Paints and writes with ${painter}` : `Paints with ${painter}, writes with ${writer}`
}

/** Names the assistant that was connected last, and counts the others. */
export function whoIsConnected([latest, ...others]: Connection[]): string {
  if (!latest) return 'No assistant connected'
  return `Connected to ${latest.assistant}${others.length > 0 ? ` and ${others.length} more` : ''}`
}
