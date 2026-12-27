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

const signInHalfway = async (page: Page, question: string) => {
  await page.goto(question)
  await expect(page.getByText('Sign in to connect your assistant.')).toBeVisible()
  await page.getByRole('button', { name: 'Go on without an account' }).click()
}

test('an assistant is allowed, suggests a person who is kept, and is disconnected', async ({ page, request, baseURL }) => {
  const helper = await assistant(request, baseURL)
  let story: string | null = null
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
    story = (await copySample(page, 'Berth Nine')).campaignId
    const suggested = await callTool(request, access, 'suggest_person', {
      storyId: story,
      person: {
        name: 'Mira Voss', role: 'Smuggler', wants: 'A way out', fears: 'Deep water', look: 'Tall, in a wet coat', voice: 'Low', hello: 'You again.',
        ask: [{ topic: 'The ship', say: 'What ship?', how: 'Too fast' }], push: [], never: 'That she was there', sheet: { body: '4' },
      },
      secrets: [{ name: 'the ship', text: 'The ship is empty.' }],
    })
    const { result } = (await suggested.json()) as { result: { isError: boolean; content: [{ text: string }] } }
    const [{ text }] = result.content
    expect(result.isError, text).toBe(false)
    const { link } = JSON.parse(text) as { link: string }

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
    if (story) await removeStory(page, story)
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
