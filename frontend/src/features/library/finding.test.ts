import type { CampaignCard, LastPlayed } from '@/api/contract'
import { find, gamesIn, lastPlayedOf, type Search } from './finding'

const card = (id: string, patch: Partial<CampaignCard> = {}): CampaignCard => ({ id, game: 'shadowrun-6e', title: id, premise: '', language: 'en', people: 0, pinned: false, ...patch })
const played = (campaignId: string, at: string | null): LastPlayed => ({ campaignId, sessionId: `${campaignId}-1`, at })
const search = (patch: Partial<Search> = {}): Search => ({ words: '', game: null, order: 'newest', ...patch })
const ids = (cards: CampaignCard[]) => cards.map(({ id }) => id)

const STORIES = [
  card('mill', { title: 'Le Moulin à Écorces', premise: 'Le blé crie la nuit.', game: 'fifth-edition' }),
  card('files', { title: 'The Harmon Files', premise: 'A truck of tuna.' }),
  card('quota', { title: 'Das Lächeln', premise: 'Ein Balloon für große Füße.', game: 'paranoia-perfect' }),
]

it('finds words in the title and in what a story is about, whatever their case and accents', () => {
  expect(ids(find(STORIES, search({ words: 'ecorces' })))).toEqual(['mill'])
  expect(ids(find(STORIES, search({ words: ' TUNA ' })))).toEqual(['files'])
  expect(ids(find(STORIES, search({ words: 'fusse' })))).toEqual(['quota'])
  expect(ids(find(STORIES, search({ words: 'große' })))).toEqual(['quota'])
})

it('needs every word, in any order and across title and premise', () => {
  expect(ids(find(STORIES, search({ words: 'truck harmon' })))).toEqual(['files'])
  expect(find(STORIES, search({ words: 'truck moulin' }))).toEqual([])
})

it('narrows to one game', () => {
  expect(ids(find(STORIES, search({ game: 'paranoia-perfect' })))).toEqual(['quota'])
  expect(find(STORIES, search({ game: 'draw-steel' }))).toEqual([])
})

it('keeps the newest first until another order is asked for', () => {
  expect(ids(find(STORIES, search()))).toEqual(['mill', 'files', 'quota'])
  expect(ids(find(STORIES, search({ order: 'name' })))).toEqual(['quota', 'mill', 'files'])
})

it('puts what was played last first, then what was played before anybody took note, then the rest from the newest', () => {
  const stories = [...STORIES, card('old'), card('older')]
  const evenings = [played('files', '2026-02-01T20:00:00Z'), played('older', '2026-01-01T20:00:00Z'), played('quota', null)]
  expect(ids(find(stories, search({ order: 'played' }), evenings))).toEqual(['files', 'older', 'quota', 'mill', 'old'])
})

it('counts numbers in a name the way people do, and puts stories without one last', () => {
  const stories = [card('none', { title: '' }), card('ten', { title: 'Part 10' }), card('two', { title: 'part 2' })]
  expect(ids(find(stories, search({ order: 'name' })))).toEqual(['two', 'ten', 'none'])
})

it('counts the stories of each game they have, always in the same order', () => {
  expect(gamesIn(STORIES)).toEqual([{ game: 'shadowrun-6e', count: 1 }, { game: 'paranoia-perfect', count: 1 }, { game: 'fifth-edition', count: 1 }])
})

it('counts the stories of games that have no face as well, after the others', () => {
  expect(gamesIn([card('late', { game: 'lanterns-2e' }), card('early', { game: 'anvils' }), ...STORIES]).map(({ game }) => game))
    .toEqual(['shadowrun-6e', 'paranoia-perfect', 'fifth-edition', 'anvils', 'lanterns-2e'])
})

it('goes on with the story that was played last and is still there', () => {
  const evenings = [played('removed', '2026-03-01T20:00:00Z'), played('files', '2026-02-01T20:00:00Z'), played('mill', null)]
  expect(lastPlayedOf(STORIES, evenings)).toMatchObject({ story: { id: 'files' }, sessionId: 'files-1' })
  expect(lastPlayedOf(STORIES, [played('mill', null)])).toBeNull()
  expect(lastPlayedOf(STORIES, [])).toBeNull()
})
