import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { useShelf } from '@/api/books'
import type { Book, BookWords, Game, Shelf } from '@/api/contract'
import { isOffered, useGames } from '@/api/ruleset'
import { PageBar } from '@/app/PageBar'
import { Loading, Trouble } from '@/app/states'
import { useUsualLanguage } from '@/language'
import { Backdrop, Icon, type IconName, useDroppedFiles } from '@/ui'
import { guessFrom } from '../guess'
import { useSending } from '../sending'
import { useSettled } from '../useSettled'
import { KINDS, roomText } from '../words'
import { AddBooks } from './AddBooks'
import { type Candidate, problemWith, roomLeft } from './candidates'
import { EditBook, RemoveBook } from './ChangeBook'
import { ChooseFiles } from './ChooseFiles'
import { GameShelf } from './GameShelf'
import { OnTheirWay } from './OnTheirWay'

const QUIET = 150

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function MyBooksPage() {
  const shelf = useShelf()
  const games = useGames()
  const error = shelf.error ?? games.error
  if (shelf.data === null) return <Navigate to="/" replace />
  if (shelf.data && games.data) return <MyBooks shelf={shelf.data} games={games.data} />
  if (error) return <Trouble error={error} onRetry={() => { void shelf.refetch(); void games.refetch() }} />
  return <Loading />
}

function MyBooks({ shelf: { books, most, used, room }, games }: { shelf: Shelf; games: Game[] }) {
  const { sending, parcels } = useSending()
  const language = useUsualLanguage()
  const [asked] = useSearchParams()
  const offered = games.filter(isOffered)
  const usualGame = offered.find(({ key }) => key === asked.get('game')) ?? offered.find(({ key }) => key === books.at(-1)?.game) ?? offered[0]
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [editing, setEditing] = useState<Book | null>(null)
  const [removing, setRemoving] = useState<Book | null>(null)
  const [typed, setTyped] = useState('')
  const words = useSettled(typed.trim(), QUIET)

  const take = async (files: File[]) => {
    if (!usualGame) return
    const added = await Promise.all(files.map(async (file): Promise<Candidate> => ({
      key: crypto.randomUUID(), file, words: guessFrom(file.name, { game: usualGame.key, games: offered.map(({ key }) => key), language }), problem: await problemWith(file),
    })))
    setCandidates((now) => [...now, ...added.filter(({ file }) => !now.some((one) => one.file.name === file.name && one.file.size === file.size))])
  }
  const over = useDroppedFiles((files) => void take(files))
  const change = (key: string, next: BookWords) => setCandidates((now) => now.map((one) => (one.key === key ? { ...one, words: next } : one)))
  const add = (chosen: Candidate[]) => {
    setCandidates([])
    void sending.add(chosen.map(({ file, words: { title, ...rest } }) => ({ file, words: { ...rest, title: title.trim() } })))
    window.scrollTo({ top: 0 })
  }

  const matching = (game: Game) => {
    const own = books.filter((book) => book.game === game.key)
    if (words === '') return own
    return own.filter((book) => plain(`${book.title} ${KINDS[book.kind]}`).includes(plain(words)))
  }
  const isEmpty = books.length === 0 && parcels.length === 0

  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <PageBar />
      <main className="gutter pb-20">
        <div className="mx-auto max-w-[1280px]">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-[clamp(8px,3vh,32px)] pb-8">
            <div>
              <h1 className="font-display text-hero">Sourcebooks</h1>
              {!isEmpty && <p className="mt-1 text-mute">{books.length} of {most}. {used !== undefined && room !== undefined && `${roomText(used, room)}. `}Visible only to this account.</p>}
            </div>
            {!isEmpty && <ChooseFiles look="go" onFiles={(files) => void take(files)} className="mb-2 px-7 text-lg">Add books</ChooseFiles>}
          </div>
          {isEmpty && <FirstBook onFiles={(files) => void take(files)} />}
          <OnTheirWay parcels={parcels} sending={sending} />
          {books.length > 0 && (
            <>
              <label className="relative mb-4 block max-w-[560px]">
                <span className="sr-only">Search your shelf</span>
                <span aria-hidden="true" className="absolute inset-y-0 left-4 grid place-items-center text-mute"><Icon name="look" /></span>
                <input type="search" autoComplete="off" spellCheck={false} placeholder="A title, a rule, a creature" value={typed} onChange={(event) => setTyped(event.target.value)}
                  className="min-h-13 w-full rounded-[min(var(--round-panel),14px)] border border-line bg-panel pr-4 pl-12 text-lg focus:border-transparent focus:outline-3 focus:outline-offset-0" />
              </label>
              <div className="flex flex-wrap gap-4">
                {games.map((game) => {
                  const own = books.filter((book) => book.game === game.key)
                  return own.length > 0 && <GameShelf key={game.key} game={game} books={own} words={words} matching={matching(game)} onEdit={setEditing} onRemove={setRemoving} />
                })}
              </div>
            </>
          )}
        </div>
      </main>
      {candidates.length > 0 && (
        <AddBooks candidates={candidates} games={offered} books={books} room={roomLeft(most, books.length, parcels.length)} onChange={change} onFiles={(files) => void take(files)}
          onLeaveOut={(key) => setCandidates((now) => now.filter((one) => one.key !== key))} onAdd={add} onClose={() => setCandidates([])} />
      )}
      {editing && <EditBook key={editing.id} book={editing} games={games.filter((game) => isOffered(game) || game.key === editing.game)} onClose={() => setEditing(null)} />}
      {removing && <RemoveBook book={removing} onClose={() => setRemoving(null)} />}
      {over && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-3 z-60 grid animate-[fade_.15s] place-content-center justify-items-center gap-4 rounded-panel border-4 border-dashed border-accent bg-sheet/92 text-center">
          <Icon name="books" size={72} /><p className="font-display text-hero">Let go here</p>
        </div>
      )}
    </div>
  )
}

const PROMISES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'look', title: 'Full-text search', text: 'Finds rules, tables and creatures as you type, with their page numbers.' },
  { icon: 'book', title: 'Original pages', text: 'Opens the PDF at the matching page, next to the scene or the fight.' },
  { icon: 'lock', title: 'Privacy', text: 'Files and titles are visible only to the account that added them.' },
]

const FirstBook = ({ onFiles }: { onFiles: (files: File[]) => void }) => (
  <section className="rounded-panel bg-panel p-6 sm:p-10">
    <h2 className="font-display text-[clamp(34px,4vw,60px)] text-balance">Never leaf through a rulebook again</h2>
    <p className="mt-3 max-w-[640px] text-read text-pretty text-mute">Add rulebooks as PDF files to search them and open their pages during a game.</p>
    <div className="mt-7 grid justify-items-center gap-3 rounded-panel border-2 border-dashed border-line px-5 py-10 text-center">
      <span className="text-mute"><Icon name="books" size={52} /></span>
      <ChooseFiles look="go" onFiles={onFiles} className="px-7 text-lg">Choose PDF files</ChooseFiles>
      <p className="text-mute pointer-coarse:hidden">or drop them anywhere on this page</p>
    </div>
    <ul className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-3">
      {PROMISES.map(({ icon, title, text }) => (
        <li key={title} className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3"><span className="mt-0.5 text-known"><Icon name={icon} size={24} /></span><div><h3 className="text-lg leading-tight font-bold">{title}</h3><p className="mt-1 text-pretty text-mute">{text}</p></div></li>
      ))}
    </ul>
  </section>
)
