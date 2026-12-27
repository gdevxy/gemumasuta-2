import { ApiError, unreachable } from '@/api/client'
import type { Book, BookWords, NewBook, Upload } from '@/api/contract'
import type { Refusal } from '@/test/answers'
import { fakeLibrary } from '@/test/library'
import { additionOf } from '@/test/data/books'
import { digestOf } from './digest'
import type { FileStore, KeptFile } from './kept'
import { type Backend, type Claim, Sending } from './Sending'

const PIECE = 1024

const words = (title: string): BookWords => ({ title, game: 'shadowrun-6e', kind: 'RULES', language: 'en' })
const fileOf = (title: string) => new File([additionOf(title).bytes], `${title}.pdf`)

const memory = (kept: KeptFile[] = []): FileStore & { kept: Map<string, KeptFile> } => {
  const all = new Map(kept.map((one) => [one.key, one]))
  return {
    kept: all,
    all: () => Promise.resolve([...all.values()]),
    keep: (one) => { all.set(one.key, one); return Promise.resolve(one.file) },
    note: (note) => {
      const one = all.get(note.key)
      if (one) all.set(note.key, { ...one, ...note })
      return Promise.resolve()
    },
    forget: (key) => { all.delete(key); return Promise.resolve() },
  }
}

function setUp({ store = memory(), claim = () => Promise.resolve(() => undefined), change = {}, library = fakeLibrary({ books: 'none', pieceSize: PIECE }) }: { store?: ReturnType<typeof memory>; claim?: Claim; change?: Partial<Backend>; library?: ReturnType<typeof fakeLibrary> } = {}) {
  const answer = async <T,>(method: string, path: string, params: Record<string, string> = {}, body?: unknown) => {
    await Promise.resolve()
    const route = library.routes.find(([one, address]) => one === method && address === path)
    if (!route) throw new Error(path)
    try {
      return structuredClone((route[2] as (params: Record<string, string>, body: unknown, headers: object) => unknown)(params, body, {})) as T
    } catch (error) {
      const { status, message, reason } = error as Refusal
      throw new ApiError(status, message, reason)
    }
  }
  const sent: number[] = []
  const backend: Backend = {
    list: () => answer<Upload[]>('GET', '/books/uploads'),
    open: (book: NewBook) => answer<Upload>('POST', '/books/uploads', {}, book),
    piece: async (id, number, piece) => {
      sent.push(number)
      return answer<Upload>('PUT', '/books/uploads/:id/pieces/:number', { id, number: String(number) }, new Uint8Array(piece))
    },
    finish: (id) => answer<Book>('POST', '/books/uploads/:id/finish', { id }),
    drop: (id) => answer('DELETE', '/books/uploads/:id', { id }),
  }
  const arrived: string[] = []
  const sending = new Sending({
    owner: 'robin', store, claim, firstRetry: 1, backend: { ...backend, ...change }, onArrived: (title) => arrived.push(title),
    fingerprint: async (file, { onProgress }) => { onProgress?.(file.size); return digestOf(file) },
  })
  const stageOf = (title: string) => sending.getState().find((one) => one.words.title === title)?.stage
  return { sending, backend, sent, arrived, stageOf, store, library }
}

test('books arrive one after the other, and nothing of them is left here', async () => {
  const { sending, arrived, store, library } = setUp()
  await sending.add([{ file: fileOf('Tides'), words: words('Tides') }, { file: fileOf('Ropes'), words: words('Ropes') }])
  await vi.waitFor(() => expect(arrived).toEqual(['Tides', 'Ropes']))
  expect(sending.getState()).toEqual([])
  expect(store.kept.size).toBe(0)
  expect([...library.shelf.values()].map(({ bytes }) => bytes)).toEqual([additionOf('Tides').bytes, additionOf('Ropes').bytes])
})

test('a connection that fails is tried again, and the same piece is sent once more', async () => {
  const made = setUp()
  let failures = 3
  const { sending, arrived, sent } = setUp({
    library: made.library,
    change: { piece: (id, number, piece, options) => (failures-- > 0 ? Promise.reject(unreachable()) : made.backend.piece(id, number, piece, options)) },
  })
  const stages = new Set<string>()
  sending.subscribe(() => sending.getState().forEach(({ stage }) => stages.add(stage)))
  await sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
  expect(stages).toContain('offline')
  expect(sent).toEqual([])
  expect(new Set(made.sent).size).toBe(made.sent.length)
})

test('after a reload only what is missing is sent', async () => {
  const store = memory()
  const before = setUp({ store })
  const stuck = setUp({ store, library: before.library, change: { piece: (id, number, piece, options) => (number < 2 ? before.backend.piece(id, number, piece, options) : new Promise(() => undefined)) } })
  await stuck.sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(before.sent).toEqual([0, 1]))
  await vi.waitFor(() => expect(store.kept.values().next().value?.sha256).toBeTruthy())
  stuck.sending.close()

  const after = setUp({ store, library: before.library })
  await after.sending.begin()
  await vi.waitFor(() => expect(after.arrived).toEqual(['Tides']))
  expect(after.sent[0]).toBe(2)
})

test('a refusal is told and the next book goes on', async () => {
  const { sending, arrived } = setUp()
  await sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
  await sending.add([{ file: fileOf('Tides'), words: words('Tides again') }, { file: fileOf('Ropes'), words: words('Ropes') }])
  await vi.waitFor(() => expect(arrived).toEqual(['Tides', 'Ropes']))
  expect(sending.getState()).toMatchObject([{ stage: 'refused', why: 'This book is on your shelf already.' }])
})

test('a paused book waits for the GM and lets the others pass', async () => {
  const { sending, arrived, stageOf } = setUp()
  const adding = sending.add([{ file: fileOf('Tides'), words: words('Tides') }, { file: fileOf('Ropes'), words: words('Ropes') }])
  const [first] = sending.getState()
  sending.pause(first?.key ?? '')
  await adding
  await vi.waitFor(() => expect(arrived).toEqual(['Ropes']))
  expect(stageOf('Tides')).toBe('paused')
  sending.goOn(first?.key ?? '')
  await vi.waitFor(() => expect(arrived).toEqual(['Ropes', 'Tides']))
})

test('a book that is not wanted leaves the screen only when this browser has forgotten it, and the server is told even when the page closes', async () => {
  const store = memory()
  let forgotten = () => {}
  const slow = { ...store, forget: (key: string) => new Promise<void>((resolve) => { forgotten = () => { store.kept.delete(key); resolve() } }) }
  const dropped: unknown[] = []
  const { sending, stageOf, sent } = setUp({ store: slow, change: { piece: () => new Promise(() => undefined), drop: (...told) => { dropped.push(told); return Promise.resolve() } } })
  await sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(stageOf('Tides')).toBe('sending'))
  await vi.waitFor(() => expect(store.kept.values().next().value?.sha256).toBeTruthy())
  const gone = sending.drop(sending.getState()[0]?.key ?? '')
  await Promise.resolve()
  expect(stageOf('Tides')).toBeDefined()
  forgotten()
  await gone
  expect(sending.getState()).toEqual([])
  expect(dropped).toEqual([[expect.any(String), { keepalive: true }]])
  expect(sent).toEqual([])
})

test('a file is written once, and what happens to it is noted beside it', async () => {
  const store = memory()
  const keep = vi.spyOn(store, 'keep')
  const { sending, arrived } = setUp({ store })
  const adding = sending.add([{ file: fileOf('Tides'), words: words('Tides') }, { file: fileOf('Ropes'), words: words('Ropes') }])
  const key = sending.getState()[1]?.key ?? ''
  sending.pause(key)
  await adding
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
  expect(store.kept.get(key)?.paused).toBe(true)
  sending.goOn(key)
  expect(store.kept.get(key)?.paused).toBe(false)
  await vi.waitFor(() => expect(arrived).toEqual(['Tides', 'Ropes']))
  expect(keep).toHaveBeenCalledTimes(2)
})

test('a book that was begun on another device needs its own file again', async () => {
  const { sending, backend, arrived } = setUp()
  const file = fileOf('Tides')
  await backend.open({ ...words('Tides'), size: file.size, sha256: await digestOf(file), mine: true })
  await sending.begin()
  const [parcel] = sending.getState()
  expect(parcel?.stage).toBe('file')
  const other = additionOf('Tides').bytes.slice()
  other[100] = 65
  await sending.bring(parcel?.key ?? '', new File([other], 'other.pdf'))
  await vi.waitFor(() => expect(sending.getState()[0]?.why).toMatch(/another file/))
  await sending.bring(parcel?.key ?? '', file)
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
})

test('what another window sends is left to it', async () => {
  const store = memory([{ key: 'k', owner: 'robin', file: fileOf('Tides'), words: words('Tides'), sha256: null, paused: false, since: 1 }])
  let letGo: () => void = () => undefined
  const { sending, sent, stageOf, arrived } = setUp({ store, claim: (_, wait) => (wait ? new Promise((resolve) => { letGo = () => resolve(() => undefined) }) : Promise.resolve(null)) })
  await sending.begin()
  expect(stageOf('Tides')).toBe('elsewhere')
  expect(sent).toEqual([])
  letGo()
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
})

test("somebody else's files are not touched", async () => {
  const { sending, stageOf } = setUp({ store: memory([{ key: 'k', owner: 'sam', file: fileOf('Tides'), words: words('Tides'), sha256: null, paused: false, since: 1 }]) })
  await sending.begin()
  expect(stageOf('Tides')).toBeUndefined()
})

const beingFinished = () => new ApiError(409, 'This was changed somewhere else in the meantime.', 'BEING_FINISHED')

/** A server that is asked to finish, and whose first answer never comes back. */
function losing({ wakesAfter }: { wakesAfter: number }) {
  const made = setUp()
  let asked = 0
  let begun = false
  const finish: Backend['finish'] = async (id, options) => {
    asked++
    if (!begun) {
      begun = true
      if (wakesAfter === 0) await made.backend.finish(id, options)
      throw unreachable()
    }
    if (asked > wakesAfter || made.library.shelf.size > 0) return made.backend.finish(id, options)
    throw beingFinished()
  }
  return { ...setUp({ library: made.library, store: made.store, change: { ...made.backend, finish } }), asked: () => asked, made }
}

test('a connection that is lost while the server still finishes is waited out', async () => {
  const { sending, arrived, made, asked } = losing({ wakesAfter: Infinity })
  const stages: string[] = []
  sending.subscribe(() => sending.getState().forEach(({ stage }) => stages.push(stage)))
  await sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(asked()).toBeGreaterThan(7))
  expect(sending.getState()).toMatchObject([{ stage: 'closing', why: null }])
  expect(stages.slice(stages.indexOf('closing'))).not.toContain('sending')

  const [upload] = await made.backend.list()
  await made.backend.finish(upload?.id ?? '')
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
  expect(sending.getState()).toEqual([])
  expect(made.store.kept.size).toBe(0)
})

test('a book that was finished has arrived, also when the answer was lost', async () => {
  const { sending, arrived, library } = losing({ wakesAfter: 0 })
  await sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
  expect(sending.getState()).toEqual([])
  expect(library.shelf.size).toBe(1)
})

test('it has arrived too when the page was closed before the answer came', async () => {
  const made = setUp()
  const before = setUp({ library: made.library, store: made.store, change: { ...made.backend, finish: async (id) => { await made.backend.finish(id); return new Promise(() => undefined) } } })
  await before.sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(made.library.shelf.size).toBe(1))
  before.sending.close()

  const after = setUp({ library: made.library, store: made.store })
  await after.sending.begin()
  await vi.waitFor(() => expect(after.arrived).toEqual(['Tides']))
  expect(after.sending.getState()).toEqual([])
})

test('a server that was restarted while it finished is asked until it begins anew', async () => {
  const minutes = vi.spyOn(Date, 'now')
  let now = 1_800_000_000_000
  minutes.mockImplementation(() => now)
  const made = setUp()
  let first = true
  let freeAt = 0
  const { sending, arrived } = setUp({ library: made.library, change: { ...made.backend, finish: (id) => {
    if (first) {
      first = false
      freeAt = now + 15 * 60_000
      return Promise.reject(unreachable())
    }
    if (now >= freeAt) return made.backend.finish(id)
    now += 2 * 60_000
    return Promise.reject(beingFinished())
  } } })
  await sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
  minutes.mockRestore()
})

test('a server that lost a piece gets it again', async () => {
  const made = setUp()
  let lost = false
  const { sending, arrived } = setUp({ library: made.library, change: { ...made.backend, finish: async (id) => {
    if (lost) return made.backend.finish(id)
    lost = true
    const [upload] = await made.backend.list()
    made.library.lose(upload?.id ?? '', 1)
    return made.backend.finish(id)
  } } })
  await sending.add([{ file: fileOf('Tides'), words: words('Tides') }])
  await vi.waitFor(() => expect(arrived).toEqual(['Tides']))
  expect(made.sent.filter((number) => number === 1)).toHaveLength(2)
})
