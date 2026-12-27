import { FEWEST_LETTERS, useFound } from '@/api/books'
import type { Book } from '@/api/contract'
import { classes, ErrorNote, Icon } from '@/ui'
import { Excerpt } from '../Excerpt'
import { placesOf } from '../places'
import { useSettled } from '../useSettled'
import { PASSAGES, placeName } from '../words'

const MOST = 60
const QUIET = 140

interface Props { book: Book; typed: string; onType: (typed: string) => void; page: number; onGo: (page: number, words: string) => void }

const isSearchable = ({ state }: Book) => state === 'READY' || state === 'READING'

/** Everything in one book that has these words. */
export function SearchInside({ book, typed, onType, page, onGo }: Props) {
  const words = useSettled(typed.trim(), QUIET)
  const found = useFound({ game: book.game, words, bookId: book.id, limit: MOST })
  const asked = words.length >= FEWEST_LETTERS
  const passages = asked ? placesOf(found.data?.passages ?? []) : []
  const marked = found.data?.meant ?? words

  if (!isSearchable(book)) return <p className="px-4 py-3 text-pretty text-mute">{book.state === 'PICTURES' ? 'The pages of this book are pictures, so there are no words to search.' : "The words of this book couldn't be read, so it can't be searched."}</p>
  return (
    <div>
      <div className="sticky top-0 z-1 bg-sheet px-3 pb-2.5">
        <label className="relative block">
          <span className="sr-only">Search in {book.title}</span>
          <span aria-hidden="true" className="absolute inset-y-0 left-3 grid place-items-center text-mute"><Icon name="look" size={19} /></span>
          <input autoFocus type="search" autoComplete="off" spellCheck={false} enterKeyHint="search" placeholder="A word, a name, a rule" value={typed} onChange={(event) => onType(event.target.value)}
            onKeyDown={(event) => { const [first] = passages; if (event.key === 'Enter' && first) onGo(first.page, marked) }}
            className="min-h-12 w-full rounded-[min(var(--round-panel),14px)] border border-line bg-field pr-3 pl-10.5 text-[max(16px,1em)] focus:border-transparent focus:outline-3 focus:outline-offset-0" />
        </label>
        <p role="status" className="mt-1.5 min-h-6 px-1 text-[15px] leading-6 text-mute">{asked && found.data && !found.isPlaceholderData && told(passages.length, found.data.more, found.data.meant)}</p>
      </div>
      {found.isError && asked && <ErrorNote error={found.error} title="The search didn't work" onRetry={() => void found.refetch()} />}
      <ul className={classes('grid gap-0.5 px-1.5 pb-3 transition-opacity', found.isPlaceholderData && 'opacity-60')}>
        {passages.map((passage) => {
          const isHere = passage.from.page <= page && page <= passage.to.page
          return <li key={passage.id}>
            <button type="button" aria-current={isHere ? 'location' : undefined} onClick={() => onGo(passage.page, marked)}
              className={classes('grid w-full gap-0.5 rounded-[min(var(--round-panel),12px)] px-3 py-2.5 text-left leading-snug focus-visible:-outline-offset-3', isHere ? 'bg-soft-strong' : 'hover:bg-soft')}>
              <span className="flex items-baseline gap-2">
                <b lang={book.language ?? undefined} className="min-w-0 flex-1 wrap-anywhere">{passage.heading || book.title}</b>
                <span className="shrink-0 text-[15px] text-mute tabular-nums">{placeName(passage)}</span>
              </span>
              {PASSAGES[passage.kind].name && <span className="flex items-center gap-1.5 text-[15px] font-semibold text-known"><Icon name={PASSAGES[passage.kind].icon} size={17} />{PASSAGES[passage.kind].name}</span>}
              <span lang={book.language ?? undefined} className="line-clamp-3 text-[15.5px] text-mute"><Excerpt words={passage.words} /></span>
            </button>
          </li>
        })}
      </ul>
      {book.state === 'READING' && <p className="px-4 pb-4 text-[15px] text-pretty text-mute">{book.read === 0 ? 'The words of this book are still being read.' : `So far only up to page ${book.read} of the file. The rest is still being read.`}</p>}
    </div>
  )
}

function told(count: number, more: boolean, meant: string | null) {
  if (count === 0) return 'Nothing with these words'
  const places = more ? `The first ${count} places` : count === 1 ? '1 place' : `${count} places`
  return meant ? `${places} with “${meant}”` : places
}
