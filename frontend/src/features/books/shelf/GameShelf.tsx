import { Link } from 'react-router'
import { FEWEST_LETTERS, useFound } from '@/api/books'
import type { Book, Game } from '@/api/contract'
import { ErrorNote, GameFace, Icon } from '@/ui'
import { Excerpt } from '../Excerpt'
import { type Place, placesOf } from '../places'
import { PASSAGES, placeName } from '../words'
import { BookOnShelf } from './BookOnShelf'

const MOST_FOUND = 6
/** So few books share their row with another game. */
const FEW = 2

interface Props { game: Game; books: Book[]; /** All books, or those whose name has the words. */ words: string; matching: Book[]; onEdit: (book: Book) => void; onRemove: (book: Book) => void }

const Passages = ({ passages, words, books }: { passages: Place[]; words: string; books: Book[] }) => (
  <ul className="grid gap-1 md:grid-cols-2">
    {passages.map((passage) => {
      const { icon, name } = PASSAGES[passage.kind]
      const language = books.find(({ id }) => id === passage.bookId)?.language ?? undefined
      return (
        <li key={passage.id}>
          <Link to={`/books/${passage.bookId}?${new URLSearchParams({ page: String(passage.page), q: words })}`} className="grid h-full content-start gap-0.5 rounded-[min(var(--round-panel),12px)] px-3 py-2.5 leading-snug hover:bg-soft">
            <span className="flex items-center gap-2"><span className="text-mute"><Icon name={icon} size={18} /></span><b lang={language} className="wrap-anywhere">{passage.heading || passage.book}</b>{name && <span className="text-[15px] font-semibold text-known">{name}</span>}</span>
            <span lang={language} className="line-clamp-2 text-[15.5px]"><Excerpt words={passage.words} /></span>
            <span className="text-[15px] text-mute">{placeName(passage)}, {passage.book}</span>
          </Link>
        </li>
      )
    })}
  </ul>
)

/** The books of one game, and while something is looked for also what stands in them. */
export function GameShelf({ game, books, words, matching, onEdit, onRemove }: Props) {
  const found = useFound({ game: game.key, words, limit: MOST_FOUND })
  const asked = words.length >= FEWEST_LETTERS
  const passages = asked ? placesOf(found.data?.passages ?? []) : []
  const nothing = asked && matching.length === 0 && passages.length === 0 && !found.isFetching && !found.isError
  return (
    <GameFace game={game.key} className={asked || books.length > FEW ? 'basis-full' : 'min-w-0 flex-1 basis-full lg:basis-[calc(50%-8px)]'}>
      <section aria-labelledby={`shelf-${game.key}`} className="relative isolate h-full overflow-hidden rounded-panel bg-panel px-4 pt-5 pb-7 sm:px-7 sm:pt-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id={`shelf-${game.key}`} className="font-display text-title">{game.name}</h2>
          {!asked && <p className="text-mute">{books.length === 1 ? '1 book' : `${books.length} books`}</p>}
        </div>
        {matching.length > 0 && <ul className="book-row">{matching.map((book) => <BookOnShelf key={book.id} book={book} onEdit={() => onEdit(book)} onRemove={() => onRemove(book)} />)}</ul>}
        {asked && found.isError && <ErrorNote error={found.error} title="The search didn't work" onRetry={() => void found.refetch()} className="px-0!" />}
        {passages.length > 0 && (
          <div className={matching.length > 0 ? 'mt-8' : undefined}>
            <h3 className="mb-1.5 px-3 font-semibold text-mute">{found.data?.meant ? `In these books, about “${found.data.meant}”` : 'In these books'}</h3>
            <Passages passages={passages} words={found.data?.meant ?? words} books={books} />
          </div>
        )}
        {nothing && <p className="text-mute">Nothing here about “{words}”</p>}
      </section>
    </GameFace>
  )
}
