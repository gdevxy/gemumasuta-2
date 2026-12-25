import type { Page } from '@playwright/test'
import { createFakeServer, type FakeServer, type FakeServerOptions } from '../src/test/server'

/** Answers every API request of the page from memory. */
export async function useFakeApi(page: Page, options?: FakeServerOptions): Promise<FakeServer> {
  const server = createFakeServer(options)
  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (!pathname.startsWith('/api/')) return route.continue()
    const answer = await server.handle(request.method(), pathname.slice('/api'.length), request.postDataJSON() ?? undefined)
    await route.fulfill({ status: answer.status, contentType: answer.contentType, body: answer.body }).catch(() => undefined)
  })
  return server
}
