import type { Page, Request } from '@playwright/test'
import { createFakeServer, type FakeServer, type FakeServerOptions } from '../src/test/server'

const sentJson = (request: Request): unknown => (request.headers()['content-type']?.includes('json') ? request.postDataJSON() : undefined)

/** Answers every API request of the page from memory. */
export async function useFakeApi(page: Page, options?: FakeServerOptions): Promise<FakeServer> {
  const server = createFakeServer(options)
  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (!pathname.startsWith('/api/')) return route.continue()
    const answer = await server.handle(request.method(), pathname.slice('/api'.length), sentJson(request))
    await route.fulfill({ status: answer.status, contentType: answer.contentType, body: answer.body }).catch(() => undefined)
  })
  return server
}
