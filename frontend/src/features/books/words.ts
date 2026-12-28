import type { Book, BookKind, PageRef, PassageKind } from '@/api/contract'
import type { IconName } from '@/ui'
import type { Place } from './places'

export const KINDS: Record<BookKind, string> = {
  RULES: 'Rules', CREATURES: 'Creatures', EQUIPMENT: 'Equipment', ADVENTURE: 'Adventure', OTHER: 'Something else',
}

export const PASSAGES: Record<PassageKind, { name: string | null; icon: IconName }> = {
  TEXT: { name: null, icon: 'book' }, TABLE: { name: 'Table', icon: 'tabular' }, CREATURE: { name: 'Creature', icon: 'creature' },
}

export const pageName = ({ page, printed }: Pick<PageRef, 'page' | 'printed'>) => `Page ${printed ?? page}`

export const placeName = ({ from, to }: Pick<Place, 'from' | 'to'>) => (from.page === to.page ? pageName(from) : `Pages ${from.printed ?? from.page}-${to.printed ?? to.page}`)

export const pagesText = (pages: number) => (pages === 1 ? '1 page' : `${pages} pages`)

/** Without a number, because the one on the paper is only known inside the book. */
export const readText = ({ place, pages }: Pick<Book, 'place' | 'pages'>) => `${Math.max(1, Math.round((place / pages) * 100))}% read`

/** What a GM has to know about a book before relying on it. Nothing, once all of it can be searched. */
export function stateText({ state, read, pages }: Book): string | null {
  if (state === 'READING') return read === 0 ? 'Getting to know it' : `Reading page ${read} of ${pages}`
  if (state === 'PICTURES') return 'Only pictures, so it can be read but not searched'
  if (state === 'FAILED') return "Can be read, but its words couldn't be"
  return null
}

const MEGABYTE = 1024 * 1024

export const sizeText = (bytes: number) => (bytes < MEGABYTE ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MEGABYTE).toFixed(bytes < 10 * MEGABYTE ? 1 : 0)} MB`)

const GIGABYTE = 1024 * MEGABYTE
/** Gigabytes are rounded down, so that a shelf with room left never reads as full. */
const shelfSizeText = (bytes: number) => {
  if (bytes === 0) return '0 MB'
  return bytes < GIGABYTE ? sizeText(bytes) : `${Math.floor((bytes / GIGABYTE) * 10) / 10} GB`
}

export const roomText = (used: number, room: number) => `${shelfSizeText(used)} of ${shelfSizeText(room)} used`

export const timeText = (seconds: number) => (seconds < 60 ? 'Less than a minute left' : `About ${Math.round(seconds / 60)} min left`)
