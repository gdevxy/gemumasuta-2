import { createContext, useContext } from 'react'
import type { Id, PageRef } from '@/api/contract'

/** A page to look at. `page` is null to go on where the GM stopped. */
export interface Asked { bookId: Id; page: number | null; words: string; title: string | null }

/** Somebody who stands on a page of a book. `name` is empty when nobody knows yet what they are called. */
export interface Somebody extends PageRef { name: string }

export interface BooksAtHand {
  /** False while the server knows nothing about books, or nobody has asked it yet. */
  available: boolean
  lookUp: () => void
  open: (asked: Asked) => void
  /** Somebody from a book gets a place in the story, once the GM has looked at them. */
  bring: (somebody: Somebody) => void
}

export const BooksContext = createContext<BooksAtHand>({ available: false, lookUp: () => undefined, open: () => undefined, bring: () => undefined })

/** The books of the story that is open, from everywhere in it. */
export const useBooksAtHand = () => useContext(BooksContext)

const APPLE = /mac|iphone|ipad/i.test(navigator.userAgent)

export const LOOK_UP_KEYS = APPLE ? '⌘K' : 'Ctrl K'
export const LOOK_UP_SHORTCUT = APPLE ? 'Meta+K' : 'Control+K'

/** Works while typing too, because it writes nothing. */
export const isLookUpKey = (event: KeyboardEvent) =>
  event.key.toLowerCase() === 'k' && (APPLE ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey) && !event.shiftKey && !event.altKey
