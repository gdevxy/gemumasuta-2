import type { BookWords } from '@/api/contract'

/** How far a book on its way to the shelf has come. */
export interface Note { key: string; owner: string | null; words: BookWords; sha256: string | null; paused: boolean; since: number; closing?: boolean }

/** Together with its file, kept by the browser so that it goes on after a reload. */
export interface KeptFile extends Note { file: File }

export interface FileStore {
  all: () => Promise<KeptFile[]>
  /** Answers the file as it is kept, which can be read even when the original was moved. */
  keep: (kept: KeptFile) => Promise<File>
  note: (note: Note) => Promise<void>
  forget: (key: string) => Promise<void>
}

const DATABASE = 'gemumasuta-books'
const NOTES = 'on-their-way'
const FILES = 'files'

const answerTo = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error ?? new Error('Not kept'))
})

/** An answer alone does not outlive a page that closes at once. */
const written = (store: IDBObjectStore) => new Promise<void>((resolve, reject) => {
  store.transaction.oncomplete = () => resolve()
  store.transaction.onabort = () => reject(store.transaction.error ?? new Error('Not kept'))
})

const open = () => {
  const request = indexedDB.open(DATABASE, 2)
  request.onupgradeneeded = () => {
    const database = request.result
    for (const name of [...database.objectStoreNames]) database.deleteObjectStore(name)
    database.createObjectStore(NOTES, { keyPath: 'key' })
    database.createObjectStore(FILES)
  }
  return answerTo(request)
}

async function within<T>(mode: IDBTransactionMode, work: (notes: IDBObjectStore, files: IDBObjectStore) => Promise<T>): Promise<T> {
  const database = await open()
  try {
    const transaction = database.transaction([NOTES, FILES], mode)
    return await work(transaction.objectStore(NOTES), transaction.objectStore(FILES))
  } finally {
    database.close()
  }
}

/**
 * Where the browser keeps nothing, as in some private windows, the books only wait until the page is closed.
 * Notes lie apart from the files, because Firefox and Safari can no longer read a file once it is written again.
 * The file goes first, because a private window of Safari never ends when it refuses one while something else is being written.
 */
export const browserStore: FileStore = {
  all: () => within('readonly', async (notes, files) => {
    const [known, keys, all] = await Promise.all([answerTo(notes.getAll() as IDBRequest<Note[]>), answerTo(files.getAllKeys()), answerTo(files.getAll() as IDBRequest<File[]>)])
    return known.flatMap((note) => {
      const file = all[keys.indexOf(note.key)]
      return file ? [{ ...note, file }] : []
    })
  }).catch(() => []),
  keep: ({ file, ...note }) => within('readwrite', async (notes, files) => {
    await answerTo(files.put(file, note.key))
    await answerTo(notes.put(note))
    return answerTo(files.get(note.key) as IDBRequest<File>)
  }).catch(() => file),
  note: (note) => within('readwrite', async (notes) => {
    if (await answerTo(notes.getKey(note.key))) await answerTo(notes.put(note))
  }).catch(() => undefined),
  forget: (key) => within('readwrite', async (notes, files) => {
    await Promise.all([answerTo(notes.delete(key)), answerTo(files.delete(key)), written(notes)])
  }).catch(() => undefined),
}

/** For somebody who cannot be told apart from the next person at this computer. */
export const keepsNothing: FileStore = {
  all: () => Promise.resolve([]),
  keep: ({ file }) => Promise.resolve(file),
  note: () => Promise.resolve(),
  forget: () => Promise.resolve(),
}

export const forgetAllFiles = () => within('readwrite', async (notes, files) => {
  await Promise.all([answerTo(notes.clear()), answerTo(files.clear()), written(notes)])
}).catch(() => undefined)
