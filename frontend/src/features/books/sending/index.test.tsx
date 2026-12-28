import { act, renderHook } from '@testing-library/react'
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { Me } from '@/api/contract'
import { keys } from '@/api/keys'
import { createQueryClient } from '@/api/queryClient'
import { useSending } from './index'
import { browserStore, forgetAllFiles } from './kept'
import { forgetWhatWasOnItsWay, setOnTheirWay } from './onTheirWay'

vi.mock('@/api/uploads', async (original) => ({ ...await original<object>(), listUploads: () => Promise.resolve([]), openUpload: () => new Promise(() => undefined) }))
vi.mock('./fingerprint', () => ({ fingerprintOf: () => new Promise(() => undefined), UnreadableFile: class extends Error {} }))
vi.mock('./kept', async (original) => {
  const nothing = { all: vi.fn(() => Promise.resolve([])), keep: vi.fn(({ file }: { file: File }) => Promise.resolve(file)), note: vi.fn(() => Promise.resolve()), forget: vi.fn(() => Promise.resolve()) }
  return { ...await original<object>(), browserStore: nothing, forgetAllFiles: vi.fn(() => Promise.resolve()) }
})

const account = (email: string | null): Me => ({ name: 'Robin', email, vignette: null, language: null })
const book = () => ({ file: new File(['words'], 'Tides.pdf'), words: { title: 'Tides', game: 'shadowrun-6e', kind: 'RULES', language: 'en' } } as const)

const clients: QueryClient[] = []

function signedInAs(me: Me, client = createQueryClient()) {
  clients.push(client)
  client.setQueryData(keys.me, me)
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  const { result, unmount } = renderHook(() => useSending(), { wrapper })
  return { client, result, unmount, become: (next: Me | null) => act(() => { client.setQueryData(keys.me, next) }) }
}

beforeEach(() => { vi.clearAllMocks() })
afterEach(() => act(async () => {
  clients.splice(0).forEach((client) => client.setQueryData(keys.me, null))
  await Promise.resolve()
}))

test('only the account that is signed in waits for the connection', () => {
  const listening = new Set<unknown>()
  vi.spyOn(window, 'addEventListener').mockImplementation((type, listener) => { if (type === 'online') listening.add(listener) })
  vi.spyOn(window, 'removeEventListener').mockImplementation((_, listener) => { listening.delete(listener) })
  const { become } = signedInAs(account('robin@example.org'))
  const forOne = listening.size
  expect(forOne).toBeGreaterThan(0)
  become(account('sam@example.org'))
  become(account('kim@example.org'))
  expect(listening.size).toBe(forOne)
  vi.restoreAllMocks()
})

test('the browser keeps books only for somebody it can tell apart from the next', async () => {
  const { result, become } = signedInAs(account(null))
  await act(() => result.current.sending.add([book()]))
  expect(browserStore.keep).not.toHaveBeenCalled()
  become(account('robin@example.org'))
  await act(() => result.current.sending.add([book()]))
  expect(browserStore.keep).toHaveBeenCalledOnce()
})

test('somebody else without an address does not see what the last one sent', async () => {
  const last = signedInAs(account(null))
  await act(() => last.result.current.sending.add([book()]))
  expect(last.result.current.parcels).toHaveLength(1)
  last.unmount()
  last.become(null)
  expect(signedInAs(account(null), last.client).result.current.parcels).toEqual([])
})

test('signing out leaves no file behind, also when nothing is being sent', async () => {
  setOnTheirWay(false)
  await forgetWhatWasOnItsWay()
  expect(forgetAllFiles).toHaveBeenCalledOnce()
})
