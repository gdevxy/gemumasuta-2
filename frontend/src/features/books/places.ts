import type { PageRef, Passage } from '@/api/contract'

type Page = Pick<PageRef, 'page' | 'printed'>

/** A passage to look at, and the pages it is on. Its own page is where the words were found best. */
export interface Place extends Passage { from: Page; to: Page }

const isSame = (one: Passage, other: Passage) =>
  one.kind === 'CREATURE' && other.kind === 'CREATURE' && one.bookId === other.bookId && one.heading === other.heading && one.path.join('\n') === other.path.join('\n')

const isBeside = ({ from, to }: Place, { page }: Passage) => page === from.page - 1 || page === to.page + 1

/** A heading alone says nothing that is not said by what stands below it on the same page. */
const isOnlyAbove = (one: Passage, all: Passage[]) =>
  one.words.every(({ text }) => text.trim() === '') && all.some(({ bookId, page, path }) => bookId === one.bookId && page === one.page && path.at(-1) === one.heading)

/** A creature that goes on on the next page is one answer and not two. */
export function placesOf(passages: Passage[]): Place[] {
  const places: Place[] = []
  const rest = passages.filter((one) => !isOnlyAbove(one, passages))
  for (let next = rest.shift(); next; next = rest.shift()) {
    const place: Place = { ...next, from: next, to: next }
    for (let at = rest.findIndex((one) => isSame(place, one) && isBeside(place, one)); at >= 0; at = rest.findIndex((one) => isSame(place, one) && isBeside(place, one))) {
      const [more] = rest.splice(at, 1)
      if (more && more.page < place.from.page) place.from = more
      else if (more) place.to = more
    }
    places.push(place)
  }
  return places
}
