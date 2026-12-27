import type { AiSources } from '@/api/contract'

/** Says in one line who paints and who writes. */
export function whoWorks({ providers, painting, writing }: AiSources): string {
  const nameOf = (chosen: AiSources['painting']) => providers.find(({ provider }) => provider === chosen)?.name
  const [painter, writer] = [nameOf(painting), nameOf(writing)]
  if (!painter || !writer) return 'Nothing paints or writes yet'
  return painter === writer ? `Paints and writes with ${painter}` : `Paints with ${painter}, writes with ${writer}`
}
