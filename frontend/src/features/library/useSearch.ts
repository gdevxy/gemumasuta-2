import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { GAMES } from '@/faces'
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
  return { words: address.get('find') ?? '', game: GAMES.find((game) => game === address.get('game')) ?? null, order: isOrder(order) ? order : 'newest' }
}

/** What the GM looks for stands in the address too, so that it is still there when they come back. */
export function useSearch() {
  const [address, setAddress] = useSearchParams()
  const [search, setSearch] = useState(() => readFrom(address))
  const change = (patch: Partial<Search>) => {
    const next = { ...search, ...patch }
    setSearch(next)
    setAddress(addressOf(next), { replace: true })
  }
  return { search, change, narrowed: search.words.trim() !== '' || search.game !== null }
}

export type Searching = ReturnType<typeof useSearch>
