import { useState } from 'react'
import { useSearchParams } from 'react-router'
import type { CampaignCard } from '@/api/contract'
import { useGames } from '@/api/ruleset'
import { hasFace } from '@/faces'
import { type Order, ORDERS, type Search } from './finding'

const isOrder = (text: string | null): text is Order => text !== null && Object.hasOwn(ORDERS, text)

const addressOf = ({ words, game, order }: Search) => {
  const address = new URLSearchParams()
  if (words.trim()) address.set('find', words.trim())
  if (game) address.set('game', game)
  if (order !== 'newest') address.set('order', order)
  return address
}

const readFrom = (address: URLSearchParams): Search => {
  const order = address.get('order')
  return { words: address.get('find') ?? '', game: address.get('game'), order: isOrder(order) ? order : 'newest' }
}

/** What the GM looks for stands in the address too, so that it is still there when they come back. */
export function useSearch(stories: CampaignCard[] = []) {
  const [address, setAddress] = useSearchParams()
  const [asked, setAsked] = useState(() => readFrom(address))
  const { data: games } = useGames()
  const isNamed = (game: string) => games?.some(({ key }) => key === game) ?? hasFace(game)
  const isKnown = asked.game !== null && (isNamed(asked.game) || stories.some(({ game }) => game === asked.game))
  const search: Search = { ...asked, game: isKnown ? asked.game : null }
  const change = (patch: Partial<Search>) => {
    const next = { ...search, ...patch }
    setAsked(next)
    setAddress(addressOf(next), { replace: true })
  }
  return { search, change, narrowed: search.words.trim() !== '' || search.game !== null }
}

export type Searching = ReturnType<typeof useSearch>
