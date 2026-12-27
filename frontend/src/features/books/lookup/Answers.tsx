import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useEffectEvent, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { useAssistant } from '@/api/assistant'
import { FEWEST_LETTERS, useFound, usePins, useShelf } from '@/api/books'
import type { Book, GameKey, Id, Pin } from '@/api/contract'
import { useBooksCanAnswer, useIsAnswered } from '@/api/fromBooks'
import { KeysLink } from '@/app/KeysLink'
import { ButtonLink, classes, ErrorNote, Icon, type IconName } from '@/ui'
import { type Asked, type Somebody } from '../atHand'
import { Cover } from '../Cover'
import { Excerpt } from '../Excerpt'
import { recall, remember } from '../remembered'
import { type Place, placesOf } from '../places'
import { useSettled } from '../useSettled'
import { PASSAGES, pageName, placeName, pagesText, readText, stateText } from '../words'
import { isQuestion } from './question'
import { recentIn, rememberIn } from './recent'
import { ShortAnswer } from './ShortAnswer'

const QUIET = 110
const FIRST = 12
const MORE = 50
/** Nothing in the list is chosen, and Enter belongs to the question. */
const ASKING = -1
const HINTED = 'answers-hinted'

/** What the field has to tell about the list below it. */
export interface View { listId: string; activeId: string | undefined; expanded: boolean; stale: boolean }

export interface AnswersProps {
  game: GameKey
  campaignId: Id
  typed: string
  onType: (typed: string) => void
  /** Somebody pressed Enter before the answer was there. */
  onHurry: () => void
  /** Whether that happened. Asking makes it forgotten. */
  takeHurry: () => boolean
  /** Takes the keys of the field. */
  keys: RefObject<((event: KeyboardEvent) => void) | null>
  onView: (view: View) => void
  onOpen: (asked: Asked) => void
  onBring: (somebody: Somebody) => void
}

interface Choice { key: string; choose: () => void; content: ReactNode; /** Stands on the right of the one before it. */ beside?: boolean; label?: string }
interface Group { name: string; hidden?: boolean; choices: Choice[] }

/** What the books say to the words in the field: where it stands at once, and above that a short answer for whoever asks for one. */
export default function Answers({ game, campaignId, typed, onType, onHurry, takeHurry, keys, onView, onOpen, onBring }: AnswersProps) {
  const [spot, setSpot] = useState<{ typed: string; at: number | null; limit: number }>({ typed, at: null, limit: FIRST })
  const { at, limit } = spot.typed === typed ? spot : { at: null, limit: FIRST }
  const [recent] = useState(() => recentIn(game))
  const words = useSettled(typed.trim(), typed.trim() === '' ? 0 : QUIET)
  const shelf = useShelf()
  const pins = usePins(campaignId)
  const books = shelf.data?.books.filter((book) => book.game === game) ?? []
  const found = useFound({ game, words, limit })
  const asked = typed.trim().length >= FEWEST_LETTERS
  const stale = asked && !found.isError && (words !== typed.trim() || found.isPending || found.isPlaceholderData)
  /** What was there before stays until there is something to put in its place. */
  const answered = asked && words.length >= FEWEST_LETTERS && found.data !== undefined
  const question = typed.trim()
  const canAnswer = useBooksCanAnswer()
  const assistant = useAssistant().data
  const searchable = books.some(({ state }) => state === 'READY' || state === 'READING')
  const canAsk = asked && canAnswer && searchable && assistant?.available === true
  const [askedFor, setAskedFor] = useState<string | null>(null)
  if (askedFor !== null && askedFor !== question) setAskedFor(null)
  const isAnswered = useIsAnswered({ game, campaignId, question })
  const isAsking = canAsk && (askedFor === question || isAnswered)
  const offersToAsk = canAsk && !isAsking
  const [inResults, setInResults] = useState(false)
  const [hint] = useState(() => !recall(HINTED, false))
  const hints = hint && canAnswer && searchable && assistant?.available === false && answered
  useEffect(() => { if (hints) remember(HINTED, true) }, [hints])
  const id = useId()
  const list = useRef<HTMLDivElement>(null)
  const bookOf = (bookId: Id) => books.find((book) => book.id === bookId)

  const ask = () => {
    if (!offersToAsk) return
    rememberIn(game, question)
    setAskedFor(question)
    setInResults(false)
    list.current?.scrollTo({ top: 0 })
  }
  const openPassage = ({ bookId, page, heading }: Place) => {
    rememberIn(game, words)
    onOpen({ bookId, page, words: found.data?.meant ?? words, title: heading || null })
  }

  const places = placesOf(found.data?.passages ?? [])
  const groups: Group[] = answered
    ? [{
      name: 'Found in your books', hidden: true,
      choices: [
        ...places.flatMap((passage): Choice[] => [
          { key: passage.id, choose: () => openPassage(passage), content: <Result passage={passage} language={bookOf(passage.bookId)?.language ?? undefined} /> },
          ...(passage.kind === 'CREATURE' && canAnswer
            ? [{ key: `bring ${passage.id}`, beside: true, label: `Bring into the story: ${passage.heading}`, choose: () => onBring({ ...beginningOf(passage), name: passage.heading }), content: <Bring /> }] : []),
        ]),
        ...(found.data?.more && limit === FIRST ? [{ key: 'more', choose: () => setSpot({ typed, at: active, limit: MORE }), content: <Simple icon="down">Show more</Simple> }] : []),
      ],
    }]
    : [
      { name: 'At hand in this story', choices: (pins.data ?? []).map((pin): Choice => ({ key: pin.id, choose: () => onOpen({ bookId: pin.bookId, page: pin.page, words: '', title: pin.title }), content: <AtHand pin={pin} /> })) },
      { name: 'Looked up lately', choices: recent.map((one): Choice => ({ key: `recent ${one}`, choose: () => onType(one), content: <Simple icon="clock">{one}</Simple> })) },
      { name: 'Your books', choices: books.map((book): Choice => ({ key: book.id, choose: () => onOpen({ bookId: book.id, page: null, words: '', title: null }), content: <WholeBook book={book} /> })) },
    ].filter(({ choices }) => choices.length > 0)

  const choices = groups.flatMap((group) => group.choices)
  const active = Math.min(at ?? (isAsking || (offersToAsk && isQuestion(typed)) ? ASKING : 0), choices.length - 1)
  const activeKey = choices[active]?.key
  const goTo = (place: number) => setSpot({ typed, at: place, limit })
  const openBest = useEffectEvent(() => {
    if (takeHurry() && active !== ASKING && places[0]) openPassage(places[0])
  })
  useEffect(() => { if (!stale) openBest() }, [stale])
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [activeKey])

  const press = (event: KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, PageDown: active + 5, PageUp: active - 5 }
    const next = steps[event.key]
    if (next !== undefined && choices.length > 0) {
      const single = event.key.startsWith('Arrow')
      const first = canAsk ? ASKING : 0
      const turned = next < first ? choices.length - 1 : next >= choices.length ? first : next
      const place = single ? turned : Math.max(0, Math.min(choices.length - 1, next))
      goTo(place)
      setInResults(place !== ASKING)
    } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      if (active === ASKING) ask()
      else if (stale) onHurry()
      else choices[active]?.choose()
    } else return
    event.preventDefault()
  }

  useImperativeHandle(keys, () => press)
  const listId = `${id}-list`
  const activeId = activeKey ? `${id}-${active}` : undefined
  const expanded = choices.length > 0
  useLayoutEffect(() => onView({ listId, activeId, expanded, stale }), [onView, listId, activeId, expanded, stale])

  const nothing = books.length > 0 && asked && !stale && found.data?.passages.length === 0
  const reading = books.filter(({ state }) => state === 'READING')

  return (
    <>
      <div ref={list} onScroll={({ currentTarget }) => { if (currentTarget.scrollTop === 0) setInResults(false) }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {isAsking && <ShortAnswer key={question} asked={{ game, campaignId, question }} alone={nothing} held={inResults} onOpen={onOpen} onStop={() => setAskedFor(null)} />}
        {offersToAsk && (answered || found.isError) && <AskButton isNext={active === ASKING} onAsk={ask} />}
        <div role="status" className="empty:hidden">
          {asked && !stale && found.data?.meant && <p className="px-5 pt-3.5 text-mute">Nothing has “{words}”. This is what your books say about <b className="text-ink">{found.data.meant}</b>.</p>}
          {nothing && !isAsking && <Nothing words={words} searchable={searchable} canAsk={offersToAsk} />}
          {asked && !stale && !nothing && <span className="sr-only">{places.length} found</span>}
        </div>
        {found.isError && asked && <ErrorNote error={found.error} title="Your books didn't answer" onRetry={() => void found.refetch()} className="m-2" />}
        {shelf.data && books.length === 0 && <NoBooks game={game} />}
        <div id={listId} role="listbox" onPointerMove={() => setInResults(true)} onPointerLeave={({ pointerType }) => { if (pointerType === 'mouse') setInResults(false) }}
          aria-label={answered ? 'Found in your books' : 'At hand'} className={classes('p-1.5 transition-opacity duration-200 empty:hidden sm:p-2', stale && 'opacity-75')}>
          {groups.map(({ name, hidden, choices: own }, index) => {
            const before = groups.slice(0, index).reduce((sum, group) => sum + group.choices.length, 0)
            return own.length > 0 && (
              <div key={name} role="group" aria-label={name}>
                {!hidden && <p aria-hidden="true" className="px-3 pt-3 pb-1.5 text-[15px] font-semibold text-mute">{name}</p>}
                {inRows(own).map((row) => {
                  const options = row.map((choice) => {
                    const { key, choose, content, beside, label } = choice
                    const place = before + own.indexOf(choice)
                    return (
                      <div key={key} id={`${id}-${place}`} role="option" aria-label={label} aria-selected={place === active} onClick={choose} onPointerMove={(event) => { if (event.pointerType === 'mouse' && place !== active) goTo(place) }}
                        className={classes('min-w-0 cursor-pointer scroll-my-2 rounded-[min(var(--round-panel),14px)] px-3', beside && 'grid', place === active && 'bg-soft-strong')}>
                        {content}
                      </div>
                    )
                  })
                  return row.length === 1 ? options : <div key={row[0]?.key} className="grid gap-x-1 sm:grid-cols-[minmax(0,1fr)_auto]">{options}</div>
                })}
              </div>
            )
          })}
        </div>
        {hints && (
          <p className="flex gap-2.5 px-5 pt-1 pb-5 text-[16px] text-pretty text-mute"><Icon name="companion" size={19} /><span>Your books can also answer in a few words. <KeysLink>Add a key in My AI</KeysLink> for that.</span></p>
        )}
      </div>

      <footer className={classes('flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1 border-t border-line px-5 py-2.5 pb-[max(10px,env(safe-area-inset-bottom))] text-[15px] text-mute', reading.length === 0 && 'max-sm:hidden pointer-coarse:hidden')}>
        {reading.length > 0 && <p className="flex items-center gap-2 text-pretty"><Icon name="hourglass" size={17} />{stillReading(reading)}</p>}
        <p aria-hidden="true" className="ml-auto hidden gap-4 sm:pointer-fine:flex"><span><Key>↑</Key> <Key>↓</Key> choose</span><span><Key>↵</Key> open</span></p>
      </footer>
    </>
  )
}

const beginningOf = ({ bookId, book, from: { page, printed } }: Place) => ({ bookId, book, page, printed })

const inRows = (choices: Choice[]) => choices.reduce<Choice[][]>((rows, choice) => {
  const last = rows.at(-1)
  return choice.beside && last ? [...rows.slice(0, -1), [...last, choice]] : [...rows, [choice]]
}, [])

/** Never by itself, because every answer uses up some of what the GM pays for. */
const AskButton = ({ isNext, onAsk }: { isNext: boolean; onAsk: () => void }) => (
  <div className="p-1.5 pb-0 sm:p-2 sm:pb-0">
    <button type="button" onClick={onAsk}
      className={classes('grid min-h-14 w-full grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[min(var(--round-panel),14px)] px-3 py-2 text-left leading-snug transition-colors hover:bg-soft-strong', isNext && 'bg-soft-strong')}>
      <span className="grid size-8.5 place-items-center rounded-[min(var(--round-panel),10px)] bg-accent text-on-accent"><Icon name="companion" size={20} /></span>
      <span><b className="block text-lg leading-snug">Ask your books</b><span className="block text-[15px] text-mute">A short answer, and where it stands</span></span>
      {isNext && <span aria-hidden="true" className="hidden text-[15px] text-mute sm:pointer-fine:inline"><Key>↵</Key></span>}
    </button>
  </div>
)

const Bring = () => (
  <span className="inline-flex min-h-11 items-center gap-2 font-semibold max-sm:mb-1.5 max-sm:pl-11.5">
    <Icon name="bring" size={20} />Bring into the story
  </span>
)

const stillReading = ([only, ...others]: Book[]) =>
  others.length === 0 && only ? `${only.title} is still being read, so more may turn up.` : `${others.length + 1} books are still being read, so more may turn up.`

const Key = ({ children }: { children: string }) => <kbd className="rounded-[min(var(--round-panel),5px)] border border-line px-1.5 font-[inherit] leading-5">{children}</kbd>

const Page = ({ page, printed }: Pick<Pin, 'page' | 'printed'>) => <span className="shrink-0 font-semibold tabular-nums">{pageName({ page, printed })}</span>

const Result = ({ passage, language }: { passage: Place; language: string | undefined }) => {
  const { name, icon } = PASSAGES[passage.kind]
  return (
    <div className="grid grid-cols-[34px_minmax(0,1fr)] gap-x-3 py-3 leading-snug">
      <span className={classes('mt-0.5 grid size-8.5 place-items-center rounded-[min(var(--round-panel),10px)]', name ? 'bg-known text-sheet' : 'bg-soft text-mute')}><Icon name={icon} size={20} /></span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-2.5">
          <b lang={language} className="text-lg leading-snug wrap-anywhere">{passage.heading || passage.book}</b>
          {name && <span className="text-[15px] font-semibold text-known">{name}</span>}
        </p>
        <p lang={language} className="mt-0.5 line-clamp-2 text-[16.5px]"><Excerpt words={passage.words} /></p>
        <p className="mt-1 flex gap-2 text-[15px] text-mute"><span className="shrink-0 font-semibold tabular-nums">{placeName(passage)}</span><span aria-hidden="true">·</span><span lang={language} className="truncate">{[passage.book, ...passage.path].join(' › ')}</span></p>
      </div>
    </div>
  )
}

const Simple = ({ icon, children }: { icon: IconName; children: ReactNode }) => (
  <div className="grid min-h-12 grid-cols-[34px_minmax(0,1fr)] items-center gap-x-3 font-semibold"><span className="grid place-items-center text-mute"><Icon name={icon} size={20} /></span><span className="truncate">{children}</span></div>
)

const AtHand = ({ pin }: { pin: Pin }) => (
  <div className="grid min-h-14 grid-cols-[34px_minmax(0,1fr)] items-center gap-x-3 py-1.5 leading-snug">
    <span className="grid size-8.5 place-items-center rounded-[min(var(--round-panel),10px)] bg-soft text-mute"><Icon name="pin" size={20} /></span>
    <span className="min-w-0"><b className="block truncate">{pin.title}</b><span className="flex gap-2 text-[15px] text-mute"><Page {...pin} /><span aria-hidden="true">·</span><span className="truncate">{pin.book}</span></span></span>
  </div>
)

const WholeBook = ({ book }: { book: Book }) => (
  <div className="grid min-h-14 grid-cols-[34px_minmax(0,1fr)] items-center gap-x-3 py-1.5 leading-snug">
    <Cover book={book} small className="h-11.5 w-8.5" />
    <span className="min-w-0"><b lang={book.language ?? undefined} className="block truncate">{book.title}</b><span className="block truncate text-[15px] text-mute">{stateText(book) ?? (book.place > 1 ? readText(book) : pagesText(book.pages))}</span></span>
  </div>
)

const Nothing = ({ words, searchable, canAsk }: { words: string; searchable: boolean; canAsk: boolean }) => (
  <div className="px-5 py-8 text-center">
    <p className="font-display text-heading">{canAsk ? <>No page says “{words}”</> : <>Your books say nothing about “{words}”</>}</p>
    <p className="mt-2 text-pretty text-mute">{canAsk ? 'Ask them, or try the name the book would use.' : searchable ? 'Try one word less, or the name the book would use.' : 'The books of this game are only pictures, so they can be read but not searched.'}</p>
  </div>
)

const NoBooks = ({ game }: { game: GameKey }) => (
  <div className="grid justify-items-center gap-3 px-6 py-10 text-center">
    <span className="text-mute"><Icon name="books" size={44} /></span>
    <p className="font-display text-title">No books for this game yet</p>
    <p className="max-w-[440px] text-pretty text-mute">Bring the ones you own. From then on, any rule, table or creature in them is a few letters away.</p>
    <ButtonLink to={`/books?game=${game}`} look="go" icon="add" className="mt-2">Add your books</ButtonLink>
  </div>
)
