import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import type { Connection } from '../src/api/contract'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

const QUESTION = '/connect?client_id=assistant-1&scope=stories&state=abc123'
const WARNING = 'This goes to a program on your own computer. Only allow it if you started this yourself just now.'

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

const CONNECTIONS: Connection[] = [
  { id: 'connection-2', assistant: 'OpenCode', host: '127.0.0.1', since: daysAgo(1), lastUsed: daysAgo(0) },
  { id: 'connection-1', assistant: 'Claude', host: 'claude.ai', since: '2026-03-05T12:00:00Z', lastUsed: daysAgo(1) },
]

const expectWellMade = async (page: Page) => {
  await expectNoSidewaysScroll(page)
  await expectComfortableTargets(page)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`)).toEqual([])
}

async function answer(page: Page, button: string, first?: () => Promise<void>) {
  await page.route('**/oauth2/authorize', (route) => route.fulfill({ contentType: 'text/html', body: '<title>Sent</title>' }))
  await page.goto(QUESTION)
  await first?.()
  const sent = page.waitForRequest('**/oauth2/authorize')
  await page.getByRole('button', { name: button }).click()
  const request = await sent
  await expect(page).toHaveTitle('Sent')
  return { method: request.method(), form: Object.fromEntries(new URLSearchParams(request.postData() ?? '')) }
}

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } })

    test.beforeEach(({ page }) => {
      page.on('pageerror', (error) => {
        throw error
      })
    })

    test('the address can be copied', async ({ page, context, baseURL }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await useFakeApi(page)
      await page.goto('/')
      await page.getByRole('button', { name: /^Your menu/ }).click()
      await page.getByRole('menuitem', { name: /^My AI/ }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'My AI' })).toBeVisible()
      await expect(page.getByText(`${baseURL}/mcp`, { exact: true })).toBeVisible()
      await expect(page.getByText('No assistant is connected yet.')).toBeVisible()
      await expectWellMade(page)
      await picture(page, `connect-empty-${size}`)
      const copied = async (button: string) => {
        const step = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: button }) })
        await step.getByRole('button', { name: button }).click()
        await expect(step.getByRole('status')).toHaveText('Copied')
        await expectNoSidewaysScroll(page)
        return page.evaluate(() => navigator.clipboard.readText())
      }
      expect(await copied('Copy the address')).toBe(`${baseURL}/mcp`)

      const steps = page.getByRole('list', { name: /^How to connect/ })
      await expect(steps.getByRole('link', { name: "Open Claude's connectors" })).toHaveAttribute('href', 'https://claude.ai/customize/connectors')
      await page.getByText('ChatGPT', { exact: true }).click()
      await expect(steps.getByRole('link', { name: "Open ChatGPT's plugins" })).toHaveAttribute('href', 'https://chatgpt.com/plugins')
      await page.getByText('Claude Code', { exact: true }).click()
      await expect(steps.getByRole('link')).toHaveCount(0)
      await expectWellMade(page)
      await picture(page, `connect-claude-code-${size}`)
      expect(await copied('Copy the command')).toBe(`claude mcp add --transport http gemumasuta ${baseURL}/mcp`)
      expect(await copied('Copy /mcp')).toBe('/mcp')
    })

    test('connections are listed and can be removed', async ({ page }) => {
      const server = await useFakeApi(page)
      server.connecting.connections = [...CONNECTIONS]
      await page.goto('/ai#assistant')
      const connections = page.getByRole('list', { name: 'Your connections' }).getByRole('listitem')
      await expect(connections).toHaveCount(2)
      await expect(connections.first()).toContainText('OpenCode')
      await expect(page.getByRole('switch'), 'an older server knows nothing about books').toHaveCount(0)
      await expect(connections.first()).toContainText('Connected yesterday, last used today')
      await expect(connections.last()).toContainText('Connected 5 March 2026, last used yesterday')
      const steps = page.getByRole('list', { name: 'How to connect Claude' })
      await expect(steps).toBeHidden()
      await expectWellMade(page)
      await picture(page, `connect-${size}`)
      await page.getByText('Connect another assistant').click()
      await expect(steps).toBeVisible()
      await expectWellMade(page)
      await picture(page, `connect-another-${size}`)

      await page.getByRole('button', { name: 'Remove Claude' }).click()
      const question = page.getByRole('dialog', { name: 'Remove Claude?' })
      await expect(question).toBeVisible()
      await picture(page, `connect-remove-${size}`, false)
      await question.getByRole('button', { name: 'Keep it' }).click()
      await expect(connections).toHaveCount(2)

      await page.getByRole('button', { name: 'Remove Claude' }).click()
      await question.getByRole('button', { name: 'Remove it' }).click()
      await expect(connections).toHaveCount(1)
      await expect(page.getByText('Claude is no longer connected')).toBeVisible()
      expect(server.requests).toContainEqual({ method: 'DELETE', path: '/connections/connection-1', body: undefined })
    })

    test('the question says who asks, what they may do and where access goes', async ({ page }) => {
      await useFakeApi(page)
      await page.goto(QUESTION)
      await expect(page.getByRole('heading', { level: 1, name: 'Allow Claude into your stories?' })).toBeVisible()
      const main = page.getByRole('main')
      for (const text of [
        'Signed in as Robin',
        'Claude can',
        'read all your stories, with their secrets and what happened in play',
        'suggest new stories, sessions, scenes and people, and changes to those you have',
        "Claude can't",
        'add or change anything until you keep it here',
        'remove anything',
        'Access goes to claude.ai',
      ]) {
        await expect(main).toContainText(text)
      }
      await expect(page.getByText(WARNING)).toHaveCount(0)
      await expectWellMade(page)
      await picture(page, `allow-${size}`)
    })

    test('only for their own addresses are Anthropic and OpenAI named', async ({ page }) => {
      const server = await useFakeApi(page)
      await page.goto(QUESTION)
      await expect(page.getByText('What Claude reads is sent to Anthropic, under your own agreement with them.')).toBeVisible()
      server.connecting.question = { assistant: 'ChatGPT', host: 'chatgpt.com', onThisComputer: false }
      await page.reload()
      await expect(page.getByText('What ChatGPT reads is sent to OpenAI, under your own agreement with them.')).toBeVisible()
      server.connecting.question = { assistant: 'Claude', host: 'claude.ai.example.org', onThisComputer: false }
      await page.reload()
      await expect(page.getByText('What Claude reads is sent to whoever runs its AI, under your own agreement with them.')).toBeVisible()
      await expect(page.getByRole('main')).not.toContainText('Anthropic')
      await expect(page.locator('[data-brand]'), 'a name alone earns no mark').toHaveCount(0)
    })

    test('an assistant on this computer comes with a warning', async ({ page }) => {
      const server = await useFakeApi(page)
      server.connecting.question = { assistant: 'OpenCode', host: '127.0.0.1', onThisComputer: true }
      await page.goto(QUESTION)
      await expect(page.getByText(WARNING)).toBeVisible()
      await expect(page.getByText('Access goes to 127.0.0.1')).toBeVisible()
      await expect(page.getByRole('main')).not.toContainText('Anthropic')
      await expectWellMade(page)
      await picture(page, `allow-this-computer-${size}`)

      server.connecting.question = { assistant: `An${'extraordinarily'.repeat(8)} assistant`, host: 'localhost', onThisComputer: true }
      await page.reload()
      await expect(page.getByRole('button', { name: 'Allow' })).toBeVisible()
      await expectNoSidewaysScroll(page)
      await picture(page, `allow-long-name-${size}`)
    })

    test('"Allow" and "Not now" send the answer', async ({ page }) => {
      await useFakeApi(page)
      expect(await answer(page, 'Allow')).toEqual({ method: 'POST', form: { client_id: 'assistant-1', state: 'abc123', scope: 'stories' } })
      expect(await answer(page, 'Not now')).toEqual({ method: 'POST', form: { client_id: 'assistant-1', state: 'abc123' } })
    })

    test('whoever has books says whether they may be read too', async ({ page }) => {
      const server = await useFakeApi(page)
      const mayRead = page.getByRole('switch', { name: 'It may also read my books' })
      await page.goto(QUESTION)
      await expect(page.getByRole('button', { name: 'Allow' })).toBeVisible()
      await expect(mayRead).toHaveCount(0)

      server.connecting.question = { assistant: 'Claude', host: 'claude.ai', onThisComputer: false, hasBooks: true }
      await page.reload()
      await expect(mayRead).not.toBeChecked()
      await expect(page.getByText('What it finds there is sent to Anthropic as well.')).toBeVisible()
      await expectWellMade(page)
      await picture(page, `allow-books-${size}`)
      expect((await answer(page, 'Allow')).form).toEqual({ client_id: 'assistant-1', state: 'abc123', scope: 'stories' })
      expect((await answer(page, 'Allow', async () => { await mayRead.press('Space') })).form).toEqual({ client_id: 'assistant-1', state: 'abc123', scope: 'stories', books: 'true' })
      expect((await answer(page, 'Not now', async () => { await mayRead.press('Space') })).form).not.toHaveProperty('scope')
    })

    test('each connection can be let into the books, and out again', async ({ page }) => {
      const server = await useFakeApi(page)
      server.connecting.connections = CONNECTIONS.map((connection) => ({ ...connection, books: false }))
      await page.goto('/ai#assistant')
      const claude = page.getByRole('switch', { name: 'Claude may read my books' })
      await page.getByText('Claude may read my books').click()
      await expect(claude).toBeChecked()
      await expect(page.getByRole('switch', { name: 'OpenCode may read my books' })).not.toBeChecked()
      await expectWellMade(page)
      await picture(page, `connect-books-${size}`)
      await expect.poll(() => server.connecting.connections.map(({ books }) => books)).toEqual([false, true])
      server.fail('PUT', /connections/, 500)
      await claude.press('Space')
      await expect(page.getByText(/^Not saved/)).toBeVisible()
      await expect(claude).toBeChecked()
      await claude.press('Space')
      await expect(claude).not.toBeChecked()
      await expect.poll(() => server.connecting.connections.map(({ books }) => books)).toEqual([false, false])
    })

    test('a question that was answered already says so', async ({ page }) => {
      const server = await useFakeApi(page)
      server.connecting.question = null
      await page.goto(QUESTION)
      await expect(page.getByText('This question was already answered')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Allow' })).toHaveCount(0)
      await expectWellMade(page)
      await picture(page, `allow-answered-${size}`)
    })

    test('a connection that could not start says what to do', async ({ page }) => {
      await useFakeApi(page)
      await page.goto('/connect?failed')
      await expect(page.getByText("This connection couldn't start")).toBeVisible()
      await expect(page.getByText('Remove Gemumasuta from your assistant, add it again, and try once more.')).toBeVisible()
      await expectWellMade(page)
      await picture(page, `connect-failed-${size}`)
      await page.getByRole('link', { name: 'To your stories' }).click()
      await expect(page).toHaveURL('/')
    })

    test('signing in halfway goes on with the question', async ({ page }) => {
      await useFakeApi(page, { signedIn: false })
      await page.route('**/oauth2/continue', (route) => route.fulfill({ contentType: 'text/html', body: '<title>Back at the question</title>' }))
      await page.goto('/sign-in?connecting')
      await expect(page.getByText('Sign in to connect your assistant.')).toBeVisible()
      await expectWellMade(page)
      await picture(page, `signin-connecting-${size}`)
      await page.getByRole('button', { name: 'Go on without an account' }).click()
      await expect(page).toHaveTitle('Back at the question')

      await page.goto('/sign-in?connecting')
      await expect(page).toHaveTitle('Back at the question')
    })

    test('signing in from the question keeps it', async ({ page }) => {
      await useFakeApi(page, { signedIn: false })
      await page.goto(QUESTION)
      await page.getByRole('button', { name: 'Go on without an account' }).click()
      await expect(page.getByRole('heading', { name: 'Allow Claude into your stories?' })).toBeVisible()
      await expect(page).toHaveURL(QUESTION)
    })
  })
}

test('an impatient double click answers once, and coming back allows another answer', async ({ page }) => {
  await useFakeApi(page)
  const answers: (string | null)[] = []
  await page.route('**/oauth2/authorize', (route) => {
    answers.push(route.request().postData())
    return route.fulfill({ status: 204 })
  })
  await page.goto(QUESTION)
  const allow = page.getByRole('button', { name: 'Allow' })
  await allow.dblclick()
  await allow.click()
  await expect.poll(() => answers).toEqual(['client_id=assistant-1&state=abc123&scope=stories'])

  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await allow.click()
  await expect.poll(() => answers).toHaveLength(2)
})

test('the old address of the connections leads to them', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/connect')
  await expect(page).toHaveURL('/ai#assistant')
  await expect(page.getByRole('heading', { name: 'In your own assistant' })).toBeFocused()
})

test('removing the last connection shows how to connect again', async ({ page }) => {
  const server = await useFakeApi(page)
  server.connecting.connections = CONNECTIONS.slice(1)
  await page.goto('/ai')
  await page.getByRole('button', { name: 'Remove Claude' }).click()
  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByText('No assistant is connected yet.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy the address' })).toBeVisible()
})

test('where copying is not allowed the address is selected', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await useFakeApi(page)
  await page.goto('/ai#assistant')
  await page.getByRole('button', { name: 'Copy the address' }).click()
  await expect(page.getByText(/^Copying is not allowed here\. The text is selected/)).toBeVisible()
  expect(await page.evaluate(() => getSelection()?.toString())).toMatch(/\/mcp$/)

  await page.getByText('Claude Code', { exact: true }).click()
  await page.getByRole('button', { name: 'Copy the command' }).click()
  await expect(page.getByText(/^Copying is not allowed here/)).toBeVisible()
  expect(await page.evaluate(() => getSelection()?.toString())).toMatch(/^claude mcp add --transport http gemumasuta http\S+\/mcp$/)
})

test('a connection that is already gone leaves the list', async ({ page }) => {
  const server = await useFakeApi(page)
  server.connecting.connections = [...CONNECTIONS]
  await page.goto('/ai#assistant')
  await page.getByRole('button', { name: 'Remove Claude' }).click()
  server.connecting.connections = CONNECTIONS.slice(0, 1)
  server.fail('DELETE', /connections/, 404)
  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Your connections' }).getByRole('listitem')).toHaveCount(1)
})

test('before the server knows about connections, nothing is connected', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('GET', /connections/, 404, { times: 100 })
  await page.goto('/ai#assistant')
  await expect(page.getByText('No assistant is connected yet.')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('an assistant is out of the books when that was the last word, however slow the one before was', async ({ page }) => {
  const server = await useFakeApi(page)
  server.connecting.connections = CONNECTIONS.map((connection) => ({ ...connection, books: false }))
  let changes = 0
  await page.route('**/api/connections/*', async (route) => {
    if (route.request().method() === 'PUT') {
      changes += 1
      if (changes === 1) await new Promise((resolve) => setTimeout(resolve, 600))
    }
    await route.fallback()
  })
  await page.goto('/ai#assistant')
  const claude = page.getByRole('switch', { name: 'Claude may read my books' })
  await claude.press('Space')
  await expect(claude).toBeChecked()
  await claude.press('Space')
  await expect(claude).not.toBeChecked()
  await expect.poll(() => server.requests.filter(({ method }) => method === 'PUT').map(({ body }) => body)).toEqual([{ books: true }, { books: false }])
  await expect(claude).not.toBeChecked()
  expect(server.connecting.connections.map(({ books }) => books)).toEqual([false, false])
})
