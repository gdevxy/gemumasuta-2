import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, type APIRequestContext, type Page } from '@playwright/test'

const PORT = 3199
const DOCUMENT = `http://localhost:${PORT}/assistant.json`
const NAME = 'Test assistant'

/**
 * Publishes who the assistant is, at the one address that application-local.yml knows. Whoever comes second waits for the first to withdraw it.
 *
 * @returns what withdraws it
 */
export async function publishAssistant() {
  const publisher = createServer((_, response) => {
    response.setHeader('Content-Type', 'application/json').end(
      JSON.stringify({ client_id: DOCUMENT, client_name: NAME, redirect_uris: ['http://localhost/callback'], token_endpoint_auth_method: 'none' }),
    )
  })
  await new Promise<void>((resolve, reject) => {
    const listen = () => publisher.listen(PORT, '127.0.0.1')
    publisher.once('listening', resolve)
    publisher.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') setTimeout(listen, 250)
      else reject(error)
    })
    listen()
  })
  return () => new Promise<void>((resolve) => {
    publisher.close(() => { resolve() })
    publisher.closeAllConnections()
  })
}

/** Leaves nobody of this name connected. */
export async function disconnect(page: Page) {
  await page.goto('/')
  await page.evaluate(async (name) => {
    const token = /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? ''
    const answer = await fetch('/api/connections')
    const connections = answer.ok ? ((await answer.json()) as { id: string; assistant: string }[]) : []
    for (const { id } of connections.filter(({ assistant: one }) => one === name)) {
      await fetch(`/api/connections/${id}`, { method: 'DELETE', headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) } })
    }
  }, NAME)
}

const random = () => randomBytes(32).toString('base64url')

/** What an assistant on the game master's computer does: it publishes who it is, and listens for the answer. */
export async function assistant(request: APIRequestContext, baseURL = '') {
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

export const callTool = (request: APIRequestContext, access: string, tool: string, input: object) =>
  request.post('/mcp', {
    headers: { Authorization: `Bearer ${access}`, Accept: 'application/json, text/event-stream' },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: input } },
  })

/** What the tool answered, as the assistant reads it. */
export async function ask<Answer>(request: APIRequestContext, access: string, tool: string, input: object) {
  const answer = await callTool(request, access, tool, input)
  const { result } = (await answer.json()) as { result: { isError: boolean; content: [{ text: string }] } }
  const [{ text }] = result.content
  expect(result.isError, text).toBe(false)
  return JSON.parse(text) as Answer
}

export const signInHalfway = async (page: Page, question: string) => {
  await page.goto(question)
  await expect(page.getByText('Sign in to connect your assistant.')).toBeVisible()
  await page.getByRole('button', { name: 'Go on without an account' }).click()
}
