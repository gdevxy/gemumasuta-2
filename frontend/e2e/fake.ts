import type { Page, Request } from '@playwright/test'
import { createFakeServer, type FakeServer, type FakeServerOptions } from '../src/test/server'

const sent = (request: Request): unknown => {
  const type = request.headers()['content-type'] ?? ''
  if (type.includes('json')) return request.postDataJSON()
  return type.startsWith('image/') ? (request.postDataBuffer() ?? undefined) : undefined
}

/** Answers every API request of the page from memory. */
export async function useFakeApi(page: Page, options?: FakeServerOptions): Promise<FakeServer> {
  const server = createFakeServer(options)
  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const { pathname, search } = new URL(request.url())
    if (!pathname.startsWith('/api/')) return route.continue()
    const answer = await server.handle(request.method(), pathname.slice('/api'.length) + search, sent(request))
    await route.fulfill({ status: answer.status, contentType: answer.contentType, body: answer.body }).catch(() => undefined)
  })
  await page.route('**/api/pictures/*', (route) => {
    const picture = server.pictures.get(new URL(route.request().url()).pathname.split('/').at(-1) ?? '')
    return picture ? route.fulfill({ contentType: 'image/jpeg', body: Buffer.from(picture) }) : route.fallback()
  })
  return server
}
