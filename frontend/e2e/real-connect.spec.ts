import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { copySample, picture, removeStory } from './helpers'

test.skip(!process.env.REAL_API, 'Set REAL_API=http://localhost:8080 to run against the real backend')
// One after the other, because the document has one fixed address, the one in application-local.yml.
test.describe.configure({ mode: 'serial', timeout: 60_000 })
test.use({ actionTimeout: 10_000, contextOptions: { reducedMotion: 'reduce' } })

const DOCUMENT = 'http://localhost:3199/assistant.json'
const NAME = 'Test assistant'

const publisher = createServer((_, response) => {
  response.setHeader('Content-Type', 'application/json').end(
    JSON.stringify({ client_id: DOCUMENT, client_name: NAME, redirect_uris: ['http://localhost/callback'], token_endpoint_auth_method: 'none' }),
  )
})
test.beforeAll(() => new Promise<void>((resolve) => publisher.listen(3199, '127.0.0.1', resolve)))
test.afterAll(() => {
  publisher.close()
})

let copied: string | null = null

/** Also after a test that failed halfway, so that the next one starts with nobody connected. */
test.afterEach(async ({ page }) => {
  if (copied) await removeStory(page, copied)
  copied = null
  await page.goto('/')
  await page.evaluate(async (name) => {
    const token = /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? ''
    const answer = await fetch('/api/connections')
    const connections = answer.ok ? ((await answer.json()) as { id: string; assistant: string }[]) : []
    for (const { id } of connections.filter(({ assistant: one }) => one === name)) {
      await fetch(`/api/connections/${id}`, { method: 'DELETE', headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) } })
    }
  }, NAME)
})

const random = () => randomBytes(32).toString('base64url')

/** What an assistant on the game master's computer does: it publishes who it is, and listens for the answer. */
async function assistant(request: APIRequestContext, baseURL = '') {
  const answers: URLSearchParams[] = []
  const listener = createServer((asked, response) => {
    const { pathname, searchParams } = new URL(asked.url ?? '/', 'http://localhost')
    if (pathname === '/callback') answers.push(searchParams)
    response.setHeader('Content-Type', 'text/html').end('<title>Back in the assistant</title>')
  })
  await new Promise<void>((resolve) => listener.listen(0, 'localhost', resolve))
  const redirectUri = `http://localhost:${(listener.address() as AddressInfo).port}/callback`

  const challenge = (await request.post('/mcp')).headers()['www-authenticate'] ?? ''
  const metadata = /resource_metadata="([^"]+)"/.exec(challenge)?.[1] ?? ''
  expect(metadata, 'the backend needs this address as its public address').toBe(`${baseURL}/.well-known/oauth-protected-resource/mcp`)
  const { resource, authorization_servers: [issuer] } = (await (await request.get(metadata)).json()) as { resource: string; authorization_servers: string[] }
  const server = (await (await request.get(`${issuer}/.well-known/oauth-authorization-server`)).json()) as { issuer: string; client_id_metadata_document_supported: boolean; authorization_endpoint: string; token_endpoint: string }
  expect(server.client_id_metadata_document_supported).toBe(true)

  const verifier = random()
  const state = random()
  const query = new URLSearchParams({
    response_type: 'code', client_id: DOCUMENT, redirect_uri: redirectUri, scope: 'stories', state, resource,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  })
  return {
    name: NAME,
    question: `${server.authorization_endpoint}?${query}`,
    answer: () => {
      const [answer = new URLSearchParams(), ...more] = answers
      expect(more).toEqual([])
      expect(answer.get('state')).toBe(state)
      expect(answer.get('iss')).toBe(server.issuer)
      return answer
    },
    exchange: async (code: string) => {
      const answer = await request.post(server.token_endpoint, {
        form: { grant_type: 'authorization_code', client_id: DOCUMENT, redirect_uri: redirectUri, code, code_verifier: verifier },
      })
      expect(answer.status()).toBe(200)
      return ((await answer.json()) as { access_token: string }).access_token
    },
    stop: () => listener.close(),
  }
}

const callTool = (request: APIRequestContext, access: string, tool: string, input: object) =>
  request.post('/mcp', {
    headers: { Authorization: `Bearer ${access}`, Accept: 'application/json, text/event-stream' },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: input } },
  })

/** What the tool answered, as the assistant reads it. */
async function ask<Answer>(request: APIRequestContext, access: string, tool: string, input: object) {
  const answer = await callTool(request, access, tool, input)
  const { result } = (await answer.json()) as { result: { isError: boolean; content: [{ text: string }] } }
  const [{ text }] = result.content
  expect(result.isError, text).toBe(false)
  return JSON.parse(text) as Answer
}

const signInHalfway = async (page: Page, question: string) => {
  await page.goto(question)
  await expect(page.getByText('Sign in to connect your assistant.')).toBeVisible()
  await page.getByRole('button', { name: 'Go on without an account' }).click()
}

test('an assistant is allowed, suggests a person who is kept, and is disconnected', async ({ page, request, baseURL }) => {
  const helper = await assistant(request, baseURL)
  try {
    await signInHalfway(page, helper.question)
    await expect(page.getByRole('heading', { level: 1, name: `Allow ${helper.name} into your stories?` })).toBeVisible()
    await expect(page.getByText('Signed in as Local game master')).toBeVisible()
    await expect(page.getByText('Access goes to localhost')).toBeVisible()
    await expect(page.getByText('This goes to a program on your own computer.')).toBeVisible()
    await picture(page, 'real-allow')
    await page.getByRole('button', { name: 'Allow' }).click()
    await expect(page).toHaveTitle('Back in the assistant')
    const access = await helper.exchange(helper.answer().get('code') ?? '')

    await page.goto('/')
    const { campaignId: story } = await copySample(page, 'Berth Nine')
    copied = story
    const { link } = await ask<{ link: string }>(request, access, 'suggest_person', {
      storyId: story,
      person: {
        name: 'Mira Voss', role: 'Smuggler', wants: 'A way out', fears: 'Deep water', look: 'Tall, in a wet coat', voice: 'Low', hello: 'You again.',
        ask: [{ topic: 'The ship', say: 'What ship?', how: 'Too fast' }], push: [], never: 'That she was there', sheet: { body: '4' },
      },
      secrets: [{ name: 'the ship', text: 'The ship is empty.' }],
    })

    await page.goto('/')
    const waiting = page.getByRole('region', { name: 'Waiting for you' }).getByRole('listitem').filter({ hasText: helper.name })
    await expect(waiting).toContainText('Mira Voss')
    await expect(waiting).toContainText('brings 1 secret')
    await picture(page, 'real-waiting')
    await page.goto(link)
    await expect(page.getByLabel('Name')).toHaveValue('Mira Voss')
    await picture(page, 'real-suggestion')
    await page.getByRole('button', { name: 'Keep it' }).click()
    await expect(page).toHaveURL(new RegExp(`/${story}/`))
    await expect(page.getByText('Mira Voss').filter({ visible: true }).first()).toBeVisible()
    await picture(page, 'real-kept')

    await page.goto('/connect')
    await expect(page.getByRole('listitem').filter({ hasText: helper.name })).toContainText('Connected today, last used today')
    await picture(page, 'real-connections')
    await page.getByRole('button', { name: `Remove ${helper.name}` }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Remove it' }).click()
    await expect(page.getByText(`${helper.name} is no longer connected`)).toBeVisible()
    expect((await callTool(request, access, 'list_stories', {})).status()).toBe(401)
  } finally {
    helper.stop()
  }
})

test('"Not now" gives an assistant nothing', async ({ page, request, baseURL }) => {
  const helper = await assistant(request, baseURL)
  try {
    await signInHalfway(page, helper.question)
    await page.getByRole('button', { name: 'Not now' }).click()
    await expect(page).toHaveTitle('Back in the assistant')
    expect(helper.answer().get('error')).toBe('access_denied')
    expect(helper.answer().has('code')).toBe(false)
    await page.goto('/connect')
    await expect(page.getByRole('heading', { name: 'In your own assistant' })).toBeVisible()
    await expect(page.getByText('No assistant is connected yet.')).toBeVisible()
    await expect(page.getByText(helper.name)).toHaveCount(0)
  } finally {
    helper.stop()
  }
})

interface ReadStory { title: string; people: { id: string; name: string; wants: string; readAs: string }[]; secrets: { id: string; text: string; readAs: string }[] }
interface ReadSession { session: { id: string; scenes: { id: string; name: string; place: string; readAs: string; readAloud: string[]; fight: { twist: string } | null }[] } }

const found = <Item>(item: Item | undefined): Item => {
  if (item === undefined) throw new Error('It is not in the story')
  return item
}

/** Keeping something counts its version up and changes the mark of what was read, which is no change of the story. */
const onlyWords = (read: unknown): unknown => JSON.parse(JSON.stringify(read, (key, value: unknown) => (key === 'version' || key === 'readAs' ? undefined : value)))

/**
 * An assistant that may read a story of its own, and one review of it with a change of every sort.
 *
 * @param meanwhile what the game master does while the assistant thinks
 */
async function reviewed(page: Page, request: APIRequestContext, helper: Awaited<ReturnType<typeof assistant>>, meanwhile?: (story: { campaignId: string; sessionId: string; bar: string }) => Promise<void>) {
  await signInHalfway(page, helper.question)
  await page.getByRole('button', { name: 'Allow' }).click()
  await expect(page).toHaveTitle('Back in the assistant')
  const access = await helper.exchange(helper.answer().get('code') ?? '')
  await page.goto('/')
  const { campaignId, sessionId } = await copySample(page, 'Berth Nine')
  copied = campaignId
  const read = async () => ({
    story: await ask<ReadStory>(request, access, 'read_story', { storyId: campaignId }),
    evening: await ask<ReadSession>(request, access, 'read_session', { sessionId }),
  })

  const before = await read()
  const ines = found(before.story.people.find(({ name }) => name === 'Ines Marrow'))
  const secret = found(before.story.secrets[0])
  const bar = found(before.evening.session.scenes.find(({ name }) => name === 'The Wet Match'))
  const road = found(before.evening.session.scenes.find(({ name }) => name === 'The coast road'))
  const now = found(/^(?:\S+ ){6}\S+/.exec(found(bar.readAloud[1]))?.[0])
  await meanwhile?.({ campaignId, sessionId, bar: bar.id })
  const { link } = await ask<{ link: string }>(request, access, 'suggest_changes', {
    storyId: campaignId,
    people: [{ id: ines.id, readAs: ines.readAs, wants: `${ines.wants}, and nobody dead for it`, reason: 'A reason to spare the driver.' }],
    secrets: [{ id: secret.id, readAs: secret.readAs, text: `${secret.text} Nobody has told Ines.` }],
    scenes: [
      { id: road.id, readAs: road.readAs, fight: { twist: 'The headlights go out, all at once.' } },
      ...(meanwhile ? [{ id: bar.id, readAs: bar.readAs, place: 'A bar that never closes' }] : []),
    ],
    rewordings: [{ id: bar.id, now, instead: 'Nobody remembers when', reason: 'Shorter to read aloud.' }],
  })
  return { access, campaignId, sessionId, before, read, link, ids: { ines: ines.id, secret: secret.id, bar: bar.id, road: road.id }, now }
}

/** The game master, in another tab. */
const write = async (page: Page, path: string, label: string, text: string) => {
  const other = await page.context().newPage()
  await other.goto(path)
  await other.getByLabel(label, { exact: true }).fill(text)
  await expect(other.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await other.close()
}

test('an assistant sends a review, and exactly the changes that were chosen are in the story', async ({ page, request, baseURL }) => {
  const helper = await assistant(request, baseURL)
  try {
    const { access, campaignId, sessionId, before, read, link, ids, now } = await reviewed(page, request, helper)
    expect(await read(), 'nothing changes before it is kept').toEqual(before)
    const { suggestions } = await ask<{ suggestions: { storyId: string; kind: string; changes: number }[] }>(request, access, 'list_waiting_suggestions', {})
    expect(suggestions.find(({ storyId }) => storyId === campaignId)).toMatchObject({ kind: 'CHANGES', changes: 4 })

    await page.goto('/')
    const waiting = page.getByRole('region', { name: 'Waiting for you' }).getByRole('listitem').filter({ hasText: helper.name })
    await expect(waiting).toContainText('4 changes')
    await expect(waiting).toContainText('Ines Marrow')
    await page.goto(link)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`4 changes to ${before.story.title}`)
    await expect(page.locator('del', { hasText: now })).toBeVisible()
    await expect(page.locator('ins', { hasText: 'Nobody remembers when' })).toBeVisible()
    await expect(page.getByText('A reason to spare the driver.')).toBeVisible()
    await picture(page, 'real-changes')
    await page.getByRole('button', { name: /^Leave out ?: Secret/ }).click()
    await page.getByRole('button', { name: 'Keep 3 of 4 changes' }).click()
    await expect(page).toHaveURL(new RegExp(`/sessions/${sessionId}$`))

    const expected = structuredClone(before)
    found(expected.story.people.find(({ id }) => id === ids.ines)).wants += ', and nobody dead for it'
    const scene = (id: string) => found(expected.evening.session.scenes.find((one) => one.id === id))
    scene(ids.bar).readAloud[1] = found(scene(ids.bar).readAloud[1]).replace(now, 'Nobody remembers when')
    found(scene(ids.road).fight ?? undefined).twist = 'The headlights go out, all at once.'
    expect(onlyWords(await read())).toEqual(onlyWords(expected))

    await page.goto(`/sessions/${sessionId}/scenes/${ids.bar}`)
    await expect(page.getByLabel('Paragraph 2', { exact: true })).toHaveValue(found(scene(ids.bar).readAloud[1]))
    await expect(page.getByLabel('Paragraph 1', { exact: true })).toHaveValue(found(scene(ids.bar).readAloud[0]))
    await page.goto(`/sessions/${sessionId}/scenes/${ids.road}`)
    await expect(page.getByLabel('The twist')).toHaveValue('The headlights go out, all at once.')
    await page.goto(`/campaigns/${campaignId}/people/${ids.ines}`)
    await expect(page.getByLabel('What they want')).toHaveValue(/, and nobody dead for it$/)
    await page.goto(link)
    await expect(page.getByRole('heading', { name: 'This is not waiting any more' })).toBeVisible()
  } finally {
    helper.stop()
  }
})

test('what the game master writes after a review arrived is marked, and stays unless they say so', async ({ page, request, baseURL }) => {
  const helper = await assistant(request, baseURL)
  try {
    const { campaignId, sessionId, read, link, ids } = await reviewed(page, request, helper)
    await write(page, `/sessions/${sessionId}/scenes/${ids.bar}`, 'Paragraph 2', 'My own words.')

    await page.goto(link)
    await expect(page.getByText(`You wrote something else here since ${helper.name} read it.`)).toHaveCount(1)
    await expect(page.locator('del', { hasText: 'My own words.' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Use it anyway ?: Read aloud, paragraph 2, The Wet Match$/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Keep 3 of 4 changes' })).toBeEnabled()
    await picture(page, 'real-changes-edited')

    await write(page, `/campaigns/${campaignId}/people/${ids.ines}`, 'What they want', 'A quiet house')
    await page.getByRole('button', { name: 'Keep 3 of 4 changes' }).click()
    await expect(page.getByRole('alert')).toContainText('nothing is kept yet')
    await expect(page.getByText(`You wrote something else here since ${helper.name} read it.`)).toHaveCount(2)
    const untouched = await read()
    expect(untouched.evening.session.scenes.find(({ id }) => id === ids.road)?.fight?.twist).not.toContain('headlights go out')
    await page.getByRole('button', { name: 'Keep 2 of 4 changes' }).click()
    await expect(page).toHaveURL(new RegExp(`/sessions/${sessionId}$`))

    const after = await read()
    expect(after.evening.session.scenes.find(({ id }) => id === ids.bar)?.readAloud[1]).toBe('My own words.')
    expect(after.evening.session.scenes.find(({ id }) => id === ids.road)?.fight?.twist).toBe('The headlights go out, all at once.')
    expect(after.story.people.find(({ id }) => id === ids.ines)?.wants).toBe('A quiet house')
    expect(after.story.secrets.find(({ id }) => id === ids.secret)?.text).toMatch(/ Nobody has told Ines\.$/)
  } finally {
    helper.stop()
  }
})

test('what the game master writes while the assistant thinks is marked, and stays unless they say so', async ({ page, request, baseURL }) => {
  const helper = await assistant(request, baseURL)
  try {
    const { sessionId, read, link, ids } = await reviewed(page, request, helper, ({ sessionId, bar }) =>
      write(page, `/sessions/${sessionId}/scenes/${bar}`, 'Where it is', 'My own bar'))

    await page.goto(link)
    await expect(page.getByText(`You wrote something else here since ${helper.name} read it.`)).toHaveCount(1)
    await expect(page.getByRole('button', { name: /^Use it anyway ?: Where it is, The Wet Match$/ })).toBeVisible()
    await expect(page.locator('del', { hasText: 'My own bar' })).toBeVisible()
    await picture(page, 'real-changes-meanwhile')
    await page.getByRole('button', { name: 'Keep 4 of 5 changes' }).click()
    await expect(page).toHaveURL(new RegExp(`/sessions/${sessionId}$`))

    const bar = (await read()).evening.session.scenes.find(({ id }) => id === ids.bar)
    expect(bar?.place).toBe('My own bar')
    expect(bar?.readAloud[1]).toMatch(/^Nobody remembers when/)
  } finally {
    helper.stop()
  }
})
