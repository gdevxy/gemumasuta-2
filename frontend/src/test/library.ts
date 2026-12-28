import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import type { Book, BookWords, ConflictReason, Found, GameKey, Id, NewBook, PageRef, Passage, Pin, Upload } from '../api/contract'
import { Raw, Refusal, type Route } from './answers'
import { coverPicture, type TestBook, type TestPassage, testBooks, wordsOfText } from './data/books'

const MOST_BOOKS = 40
const LARGEST = 300 * 1024 * 1024
const MEGABYTE = 1024 * 1024
const ROOM = 2048 * MEGABYTE
const AROUND = 90

interface Stored { book: Book; source: TestBook | null; bytes: Uint8Array<ArrayBuffer> }

const conflict = (detail: string, reason: ConflictReason) => new Refusal(409, detail, reason)

const slug = (title: string) => wordsOfText(title).join('-')

const digest = (bytes: Uint8Array) => bytesToHex(sha256(bytes))

const steps = (one: string, other: string) => {
  let row = Array.from({ length: other.length + 1 }, (_, index) => index)
  for (const [at, letter] of [...one].entries()) {
    const next = [at + 1]
    for (let index = 0; index < other.length; index++) {
      next.push(Math.min((next[index] ?? 0) + 1, (row[index + 1] ?? 0) + 1, (row[index] ?? 0) + (letter === other[index] ? 0 : 1)))
    }
    row = next
  }
  return row.at(-1) ?? 0
}

const holdsAll = (words: string[], text: string) => {
  const there = wordsOfText(text)
  return words.every((word) => there.some((one) => one.startsWith(word)))
}

function excerpt(text: string, words: string[]): Passage['words'] {
  const isHit = (word: string) => { const [plain = ''] = wordsOfText(word); return words.some((one) => plain.startsWith(one)) }
  const pieces = text.split(/(\s+)/).map((piece) => ({ text: piece, hit: isHit(piece) }))
  const first = pieces.findIndex(({ hit }) => hit)
  const from = Math.max(0, first - 12)
  let length = 0
  const cut = pieces.slice(from).filter((piece) => (length += piece.text.length) < AROUND * 2)
  const shown = [...(from > 0 ? [{ text: '... ', hit: false }] : []), ...cut, { text: ' ...', hit: false }]
  return shown.reduce<Passage['words']>((all, piece) => {
    const last = all.at(-1)
    return last?.hit === piece.hit ? [...all.slice(0, -1), { ...last, text: last.text + piece.text }] : [...all, piece]
  }, [])
}

/** Books, their files and what stands in them. `books: 'unknown'` is a server that was never told about books. */
export function fakeLibrary({ books = 'some', pieceSize = 64 * 1024 }: { books?: 'some' | 'none' | 'unknown'; pieceSize?: number }) {
  const shelf = new Map<Id, Stored>()
  const uploads = new Map<Id, { upload: Upload; pieces: Map<number, Uint8Array> }>()
  const finished = new Map<Id, Id>()
  const pins = new Map<Id, Pin[]>()
  /** Pages the server reads between two looks at the shelf. */
  const pace = { pages: 2 }
  let nextId = 1

  const place = (source: TestBook, words: BookWords = source, state: Partial<Book> = {}): Book => {
    const id = `book-${slug(words.title)}`
    const { game, title, kind, language } = words
    const book: Book = {
      id, game, title, kind, language, size: source.bytes.length, pages: source.pages, read: source.pages,
      state: source.pictures ? 'PICTURES' : 'READY', place: 1, cover: true, added: '2026-12-20T18:00:00Z', ...state,
    }
    shelf.set(id, { book, source, bytes: source.bytes })
    return book
  }
  if (books === 'some') for (const source of testBooks()) place(source)

  const known = (id: Id | undefined) => {
    const stored = shelf.get(id ?? '')
    if (!stored) throw new Refusal(404, 'Unknown')
    return stored
  }
  const openUpload = (id: Id | undefined) => {
    const open = uploads.get(id ?? '')
    if (!open) throw new Refusal(404, 'Unknown')
    return open
  }
  const refOf = ({ book }: Stored, { page, printed }: Pick<TestPassage, 'page' | 'printed'>) => ({ bookId: book.id, book: book.title, page, printed })

  /** Where something stands, or null once the book is gone. */
  function pageOf(title: string, heading: string): PageRef | null {
    const stored = [...shelf.values()].find(({ book }) => book.title === title)
    const passage = stored?.source?.passages.find((one) => one.heading === heading)
    return stored && passage ? refOf(stored, passage) : null
  }
  function onPage(bookId: Id, page: number) {
    const stored = known(bookId)
    return (stored.source?.passages ?? []).filter((passage) => passage.page === page).map((passage) => ({ ...passage, ref: refOf(stored, passage) }))
  }

  function readOn() {
    for (const { book } of shelf.values()) {
      if (book.state !== 'READING') continue
      book.read = Math.min(book.pages, book.read + pace.pages)
      if (book.read > 0) book.cover = true
      if (book.read === book.pages) book.state = 'READY'
    }
  }

  function search({ game, q = '', book, limit = '20' }: Record<string, string>): Found {
    const among = [...shelf.values()].filter((stored) => stored.book.game === game && (!book || stored.book.id === book) && stored.book.state !== 'FAILED')
    const all = among.flatMap((stored) => (stored.source?.passages ?? []).filter(({ page }) => page <= stored.book.read).map((passage) => ({ stored, passage })))
    const find = (words: string[]) => words.length === 0 ? [] : all
      .filter(({ passage }) => holdsAll(words, `${passage.heading} ${passage.text}`))
      .sort((one, other) => Number(holdsAll(words, other.passage.heading)) - Number(holdsAll(words, one.passage.heading)))
    let words: string[] = wordsOfText(q)
    let found = find(words)
    let meant: string | null = null
    if (found.length === 0 && words.length > 0) {
      const vocabulary = [...new Set(all.flatMap(({ passage }) => wordsOfText(`${passage.heading} ${passage.text}`)))]
      const corrected = words.map((word) => vocabulary.filter((one) => steps(word, one) <= Math.floor(word.length / 4)).sort((one, other) => steps(word, one) - steps(word, other))[0] ?? word)
      found = find(corrected)
      if (found.length > 0) { meant = corrected.join(' '); words = corrected }
    }
    if (found.length === 0 && words.length > 1) {
      const loose = words.filter((word) => word.length > 3)
      const some = loose.flatMap((word) => find([word]))
      if (some.length > 0) { found = [...new Set(some)]; words = loose }
    }
    return {
      passages: found.slice(0, Number(limit)).map(({ stored, passage }): Passage => ({
        ...refOf(stored, passage), id: `${stored.book.id}-${passage.page}`, kind: passage.kind, heading: passage.heading, path: passage.path, words: excerpt(passage.text, words),
      })),
      more: found.length > Number(limit),
      meant,
      reading: among.filter((stored) => stored.book.state === 'READING').length,
    }
  }

  const used = () => [...[...shelf.values()].map(({ book }) => book), ...[...uploads.values()].map(({ upload }) => upload)].reduce((sum, { size }) => sum + size, 0)

  function begin({ mine, size, sha256: print, ...words }: NewBook): Upload {
    if (!mine) throw new Refusal(422, 'Confirm first that this is your own copy.')
    if (size > LARGEST) throw new Refusal(422, 'This book is larger than 300 MB.')
    if (shelf.size >= MOST_BOOKS) throw new Refusal(422, 'Your shelf is full. Remove a book to make room for this one.')
    if ([...shelf.values()].some(({ bytes }) => bytes.length === size && digest(bytes) === print)) throw conflict('Already there', 'ALREADY_THERE')
    const open = [...uploads.values()].find(({ upload }) => upload.sha256 === print)
    if (open) return open.upload
    if (used() + size > ROOM) throw new Refusal(422, `There is not enough room for this book. You have ${Math.floor(Math.max(0, ROOM - used()) / MEGABYTE)} MB left of 2 GB.`)
    const upload: Upload = {
      ...words, id: `upload-${nextId++}`, size, sha256: print, pieceSize,
      wanted: Array.from({ length: Math.ceil(size / pieceSize) }, (_, index) => index), since: new Date().toISOString(),
    }
    uploads.set(upload.id, { upload, pieces: new Map() })
    return upload
  }

  function finish(id: Id | undefined): Book {
    const before = shelf.get(finished.get(id ?? '') ?? '')
    if (before) return before.book
    const { upload, pieces } = openUpload(id)
    if (upload.wanted.length > 0) throw conflict('Pieces are missing', 'PIECES_MISSING')
    const bytes = new Uint8Array(upload.size)
    for (const [number, piece] of pieces) bytes.set(piece, number * pieceSize)
    uploads.delete(upload.id)
    if (digest(bytes) !== upload.sha256) throw new Refusal(422, 'What arrived is not the file that was announced. Add it again.')
    if (new TextDecoder('latin1').decode(bytes.slice(0, 5)) !== '%PDF-') throw new Refusal(422, 'This file is not a PDF.')
    const pages = Number(/\/Count (\d+)/.exec(new TextDecoder('latin1').decode(bytes))?.[1] ?? 1)
    const { game, title, kind, language, size } = upload
    const book: Book = { id: `book-${slug(title)}-${nextId++}`, game, title, kind, language, size, pages, read: 0, state: 'READING', place: 1, cover: false, added: new Date().toISOString() }
    shelf.set(book.id, { book, source: null, bytes })
    finished.set(upload.id, book.id)
    return book
  }

  function part(bytes: Uint8Array<ArrayBuffer>, range: string | undefined): Raw {
    const asked = /^bytes=(\d+)-(\d*)$/.exec(range ?? '')
    if (!asked) return new Raw('application/pdf', bytes, 200, { 'Accept-Ranges': 'bytes' })
    const start = Number(asked[1])
    const end = Math.min(asked[2] ? Number(asked[2]) : Infinity, bytes.length - 1)
    if (start > end) throw new Refusal(416, 'No such part')
    return new Raw('application/pdf', bytes.slice(start, end + 1), 206, { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${bytes.length}` })
  }

  const pinsOf = (campaignId: Id) => pins.get(campaignId) ?? []

  const routes: Route[] = [
    ['GET', '/books', () => {
      readOn()
      const all = [...shelf.values()].map(({ book }) => book)
      return { books: all.sort((one, other) => one.game.localeCompare(other.game) || one.title.localeCompare(other.title)), most: MOST_BOOKS, used: used(), room: ROOM }
    }],
    ['POST', '/books/uploads', (_, book: NewBook) => begin(book)],
    ['GET', '/books/uploads', () => [...uploads.values()].map(({ upload }) => upload)],
    ['PUT', '/books/uploads/:id/pieces/:number', ({ id, number }, bytes: Uint8Array) => {
      const { upload, pieces } = openUpload(id)
      const at = Number(number)
      if (bytes.length !== Math.min(pieceSize, upload.size - at * pieceSize)) throw new Refusal(422, 'This piece has the wrong size.')
      pieces.set(at, bytes)
      upload.wanted = upload.wanted.filter((one) => one !== at)
      return upload
    }],
    ['POST', '/books/uploads/:id/finish', ({ id }) => finish(id)],
    ['DELETE', '/books/uploads/:id', ({ id }) => void uploads.delete(openUpload(id).upload.id)],
    ['GET', '/books/search', (question) => search(question)],
    ['PUT', '/books/:id', ({ id }, words: BookWords) => Object.assign(known(id).book, words)],
    ['DELETE', '/books/:id', ({ id }) => {
      const { book } = known(id)
      shelf.delete(book.id)
      for (const [campaign, all] of pins) pins.set(campaign, all.filter(({ bookId }) => bookId !== book.id))
    }],
    ['GET', '/books/:id/file', ({ id }, _, { range }) => part(known(id).bytes, range)],
    ['GET', '/books/:id/cover', ({ id }) => {
      const { book, source } = known(id)
      if (!book.cover) throw new Refusal(404, 'Not there yet')
      return new Raw('image/svg+xml', coverPicture({ title: book.title, colour: source?.colour ?? '#24432f' }))
    }],
    ['GET', '/books/:id/contents', ({ id }) => known(id).source?.contents ?? []],
    ['GET', '/books/:id/pages/:page/marks', ({ id, page, q }) => known(id).source?.marks(Number(page), wordsOfText(q ?? '')) ?? []],
    ['PUT', '/books/:id/place', ({ id }, { page }: { page: number }) => { known(id).book.place = page }],
    ['GET', '/campaigns/:id/pins', ({ id = '' }) => pinsOf(id)],
    ['POST', '/campaigns/:id/pins', ({ id = '' }, { bookId, page, title }: { bookId: Id; page: number; title: string }) => {
      const stored = known(bookId)
      const printed = stored.source?.passages.find((passage) => passage.page === page)?.printed ?? null
      const same = pinsOf(id).find((pin) => pin.bookId === bookId && pin.page === page)
      const pin: Pin = { ...refOf(stored, { page, printed }), id: same?.id ?? `pin-${nextId++}`, title }
      pins.set(id, same ? pinsOf(id).map((one) => (one === same ? pin : one)) : [...pinsOf(id), pin])
      return pinsOf(id)
    }],
    ['DELETE', '/campaigns/:id/pins/:pin', ({ id = '', pin }) => {
      pins.set(id, pinsOf(id).filter((one) => one.id !== pin))
      return pinsOf(id)
    }],
  ]

  return {
    routes: books === 'unknown' ? [] : routes,
    shelf, uploads, pins, pace, search, pageOf, onPage,
    place,
    bookOf: (id: Id) => known(id).book,
    /** A piece that arrived is asked for again. */
    lose(uploadId: Id, number: number) {
      const { upload, pieces } = openUpload(uploadId)
      pieces.delete(number)
      upload.wanted = [number]
    },
    /** Marks every book of a game as one that is still being read. */
    readUpTo(game: GameKey, read: number) {
      pace.pages = 0
      for (const { book } of shelf.values()) if (book.game === game) Object.assign(book, { state: 'READING', read })
    },
  }
}
