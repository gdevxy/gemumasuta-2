import { api, ApiError, explain } from './client'

const answer = (status: number, body?: unknown) =>
  vi.fn<typeof fetch>(() => Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status })))

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'XSRF-TOKEN=; max-age=0'
})

test('writes carry the token of the cookie, reads do not', async () => {
  document.cookie = 'XSRF-TOKEN=a%2Fb'
  const fetch = answer(200, {})
  vi.stubGlobal('fetch', fetch)
  await api.post('/campaigns', { title: 'x' })
  await api.get('/campaigns')
  const headers = fetch.mock.calls.map(([, init]) => new Headers(init?.headers).get('X-XSRF-TOKEN'))
  expect(headers).toEqual(['a/b', null])
})

test('an empty answer is undefined', async () => {
  vi.stubGlobal('fetch', answer(204))
  await expect(api.delete('/campaigns/1')).resolves.toBeUndefined()
})

test.each([422, 429, 503])('an answer %i is explained in the words of the server', async (status) => {
  vi.stubGlobal('fetch', answer(status, { detail: 'A map is at most 40 wide.' }))
  const error = await api.put('/x', {}).catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(ApiError)
  expect(explain(error)).toBe('A map is at most 40 wide.')
})

test('without words of the server there are our own', async () => {
  vi.stubGlobal('fetch', answer(503))
  const error = await api.get('/x').catch((reason: unknown) => reason)
  expect(explain(error)).toContain('not answering')
})

test('other details of the server stay hidden', async () => {
  vi.stubGlobal('fetch', answer(500, { detail: 'NullPointerException' }))
  const error = await api.get('/x').catch((reason: unknown) => reason)
  expect(explain(error)).not.toContain('NullPointer')
})

test('the reason of a conflict is kept for whoever goes on', async () => {
  vi.stubGlobal('fetch', answer(409, { reason: 'PIECES_MISSING' }))
  await expect(api.post('/x')).rejects.toMatchObject({ status: 409, reason: 'PIECES_MISSING' })
})

test('an unreachable server is an error like any other', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
  await expect(api.get('/x')).rejects.toMatchObject({ status: 0 })
})

test('stopping a request keeps the abort error', async () => {
  const controller = new AbortController()
  controller.abort()
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new DOMException('Aborted', 'AbortError'))))
  await expect(api.get('/x', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' })
})
