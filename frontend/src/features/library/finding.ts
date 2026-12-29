import type { CampaignCard, GameKey, LastPlayed } from '@/api/contract'
import { GAMES, hasFace } from '@/faces'

export const ORDERS = { newest: 'Newest first', played: 'Played last', name: 'By name' } as const
export type Order = keyof typeof ORDERS

export interface Search { words: string; game: GameKey | null; order: Order }

/** Accents fall off by themselves, these letters do not. */
const SPELLED_OUT: Record<string, string> = { ß: 'ss', œ: 'oe', æ: 'ae', ø: 'o' }

const plain = (text: string) =>
  text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[ßœæø]/g, (letter) => SPELLED_OUT[letter] ?? letter)

const names = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
const byName = (one: CampaignCard, other: CampaignCard) =>
  Number(!one.title) - Number(!other.title) || names.compare(one.title, other.title)

/** `evenings` come with the latest first. */
const byLastPlayed = (evenings: LastPlayed[]) => {
  const places = new Map(evenings.map(({ campaignId }, place) => [campaignId, place]))
  const placeOf = ({ id }: CampaignCard) => places.get(id) ?? places.size
  return (one: CampaignCard, other: CampaignCard) => placeOf(one) - placeOf(other)
}

/** The story they played last, unless nobody took note of when that was. */
export function lastPlayedOf(stories: CampaignCard[], evenings: LastPlayed[]) {
  for (const { campaignId, sessionId, at } of evenings) {
    const story = stories.find(({ id }) => id === campaignId)
    if (story && at) return { story, sessionId, at }
  }
  return null
}

/** `stories` come with the newest first. */
export function find(stories: CampaignCard[], { words, game, order }: Search, evenings: LastPlayed[] = []): CampaignCard[] {
  const wanted = plain(words).split(/\s+/).filter(Boolean)
  const found = stories.filter((story) => {
    const told = plain(`${story.title} ${story.premise}`)
    return (game === null || story.game === game) && wanted.every((word) => told.includes(word))
  })
  if (order === 'name') return found.toSorted(byName)
  return order === 'played' ? found.toSorted(byLastPlayed(evenings)) : found
}

/** The games that have a face come in their usual order, the others after them. */
export const gamesIn = (stories: CampaignCard[]) =>
  [...GAMES, ...new Set(stories.map(({ game }) => game).filter((game) => !hasFace(game)).sort())].map((game) => ({ game, count: stories.filter((story) => story.game === game).length })).filter(({ count }) => count > 0)
