import { expect, type Page, test } from '@playwright/test'
import type { AiSources, Book, Found } from '../src/api/contract'
import { thickBook } from '../src/test/data/books'
import { ask, assistant, callTool, disconnect, publishAssistant } from './assistant'
import { copySample, picture, removeStory } from './helpers'

test.skip(!process.env.REAL_API, 'Set REAL_API=http://localhost:8080 to run against the real backend')
test.describe.configure({ mode: 'serial', timeout: 240_000 })
test.use({ actionTimeout: 10_000, contextOptions: { reducedMotion: 'reduce' } })

/** What PDF.js says to itself when a book is closed before it was open. */
const CLOSED_WHILE_OPENING = 'Worker was terminated'
const WORD = 'Tidewrestling'
const MISTYPED = 'tidewrestlng'
const CREATURE = 'Brinewarden'
const TABLE = 'Prices of the ropewalk'
const QUESTION = 'how does tidewrestling work?'

let title = ''
let copied: string | null = null

test.beforeEach(({ page }, { retry }) => {
  title = `Ropes and Piers ${Date.now()}${retry}`
  page.on('pageerror', (error) => {
    if (error.message !== CLOSED_WHILE_OPENING) throw error
  })
})

/** Also after a test that failed halfway, so that no book of a test stays on the shelf. */
test.afterEach(async ({ page }) => {
  if (copied) await removeStory(page, copied)
  copied = null
  await page.goto('/')
  await page.evaluate(async (name) => {
    const token = /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? ''
    const headers = { 'X-XSRF-TOKEN': decodeURIComponent(token) }
    const mine = async (path: string, all: (answer: unknown) => { id: string; title: string }[]) => {
      const answer = await fetch(path)
      return answer.ok ? all(await answer.json()).filter((one) => one.title.startsWith(name)) : []
    }
    for (const { id } of await mine('/api/books', (shelf) => (shelf as { books: { id: string; title: string }[] }).books)) await fetch(`/api/books/${id}`, { method: 'DELETE', headers })
    for (const { id } of await mine('/api/books/uploads', (uploads) => uploads as { id: string; title: string }[])) await fetch(`/api/books/uploads/${id}`, { method: 'DELETE', headers })
  }, title)
})

const signIn = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page.getByRole('button', { name: /^Your menu/ })).toBeVisible()
}

const cardOf = (page: Page, name = title) => page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) })
const read = <Answer>(page: Page, path: string) => page.evaluate(async (from) => (await fetch(`/api${from}`)).json() as Promise<unknown>, path) as Promise<Answer>
const search = (page: Page, words: string) => read<Found>(page, `/books/search?${new URLSearchParams({ game: 'shadowrun-6e', q: words })}`)
const bookNow = async (page: Page) => (await read<{ books: Book[] }>(page, '/books')).books.find((book) => book.title === title)

/** Through the page, as a game master does it, and answers what the server said when the file was complete. */
async function add(page: Page) {
  const { bytes } = thickBook(title)
  expect(bytes.length, 'it has to go in more than one piece').toBeGreaterThan(8 * 1024 * 1024)
  await page.goto('/books')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.locator('input[type=file]').first().setInputFiles({ name: 'ropes.pdf', mimeType: 'application/pdf', buffer: Buffer.from(bytes) })
  const dialog = page.getByRole('dialog', { name: 'Add a book' })
  await dialog.getByLabel('Title').fill(title)
  await dialog.getByLabel('Game').selectOption('shadowrun-6e')
  await dialog.getByLabel('What it is').selectOption('RULES')
  await dialog.getByRole('checkbox', { name: /my own cop/ }).check({ force: true })
  const finished = page.waitForResponse((response) => response.url().endsWith('/finish'), { timeout: 60_000 })
  await dialog.getByRole('button', { name: 'Put it on the shelf' }).click()
  const answer = await finished
  expect(answer.ok()).toBe(true)
  return (await answer.json()) as Book
}

async function untilItIsRead(page: Page) {
  await expect.poll(async () => (await bookNow(page))?.state, { timeout: 120_000, intervals: [1_000] }).toBe('READY')
}

const field = (page: Page) => page.getByRole('combobox', { name: 'Look it up' })
const reader = (page: Page) => page.getByRole('complementary', { name: 'Your book' })
const sheet = (page: Page, name: string) => reader(page).getByRole('group', { name, exact: true })

async function lookUp(page: Page, words: string) {
  await page.getByRole('button', { name: 'Look it up' }).click()
  await field(page).fill(words)
}

test('a book is sent, read, looked things up in, kept at hand, corrected and removed', async ({ page }) => {
  const pieces: number[] = []
  page.on('request', (request) => { if (request.method() === 'PUT' && request.url().includes('/pieces/')) pieces.push(Number(request.url().split('/').at(-1))) })
  await signIn(page)

  await test.step('it goes in pieces, and is read while the game master watches', async () => {
    const arrived = await add(page)
    expect([...pieces].sort()).toEqual([0, 1])
    expect(arrived).toMatchObject({ title, pages: 60, state: 'READING' })
    const card = cardOf(page)
    await expect(card).toBeVisible()
    await picture(page, 'real-books-reading')
    await untilItIsRead(page)
    await expect(card).toContainText('Rules, 60 pages')
    await expect(card).not.toContainText(/Getting to know it|Reading page/, { timeout: 15_000 })
    expect(await bookNow(page)).toMatchObject({ read: 60, cover: true })
    await picture(page, 'real-books-shelf')
  })

  await page.goto('/')
  const { campaignId, sessionId } = await copySample(page, 'Berth Nine')
  copied = campaignId
  await page.getByRole('link', { name: 'The Wet Match', exact: true }).first().click()

  await test.step('a typing error is understood, and the page opens with the words marked', async () => {
    await lookUp(page, MISTYPED)
    const first = page.getByRole('option').first()
    await expect(first).toContainText(WORD)
    await expect(first).toContainText(title)
    await expect(page.getByText(/This is what your books say about/)).toContainText(/tidewrest/i)
    await picture(page, 'real-books-typing-error', false)
    await page.keyboard.press('Enter')
    await expect(sheet(page, 'Page 1').locator('canvas')).toBeVisible()
    await expect(sheet(page, 'Page 1').locator('[data-mark]').first()).toBeInViewport()
    await picture(page, 'real-books-marks', false)
  })

  await test.step('tables and creatures are told apart', async () => {
    const found = await search(page, 'marshline')
    expect(found.passages.find(({ book }) => book === title)).toMatchObject({ kind: 'TABLE', heading: TABLE, page: 4 })
    await lookUp(page, CREATURE)
    const creature = page.getByRole('option', { name: new RegExp(`^${CREATURE}`) }).first()
    await expect(creature).toContainText('Creature')
    await expect(page.getByRole('option', { name: `Bring into the story: ${CREATURE}` })).toBeVisible()
    await page.keyboard.press('Escape')
  })

  await test.step('a page kept at hand is there in the evening, also after a reload', async () => {
    await reader(page).getByRole('button', { name: 'Keep this page at hand' }).click()
    const pins = page.getByRole('region', { name: 'Pages at hand' })
    await expect(pins.getByText(title)).toBeVisible()
    await page.reload()
    await expect(pins.getByText(title)).toBeVisible()
    await reader(page).getByRole('button', { name: 'Close the book' }).click()
    await page.goto(`/sessions/${sessionId}/play`)
    await page.getByRole('button', { name: 'Start the session' }).click()
    await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The Wet Match' }).click()
    await pins.getByRole('button', { name: new RegExp(title) }).first().click()
    await expect(sheet(page, 'Page 1').locator('canvas')).toBeVisible()
    await picture(page, 'real-books-evening', false)
    await reader(page).getByRole('button', { name: 'Close the book' }).click()
  })

  await test.step('without a key there are only results, one hint, and the way to do it by hand', async () => {
    const { writing } = await read<AiSources>(page, '/ai')
    if (writing !== null) {
      test.info().annotations.push({ type: 'left out', description: 'This account has a key, so what it looks like without one was not checked.' })
      return
    }
    await lookUp(page, QUESTION)
    await expect(page.getByRole('option').first()).toContainText(WORD)
    await expect(page.getByRole('button', { name: /^Ask your books/ })).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await field(page).fill(CREATURE)
    await page.getByRole('option', { name: `Bring into the story: ${CREATURE}` }).click()
    const dialog = page.getByRole('dialog', { name: 'Bring into the story' })
    await expect(dialog.getByRole('link', { name: 'Add an AI key' })).toBeVisible()
    await dialog.getByRole('button', { name: 'Fill them in myself' }).click()
    await dialog.getByRole('button', { name: `Keep ${CREATURE}` }).click()
    await page.getByRole('link', { name: `Open ${CREATURE}` }).click()
    await expect(page.getByRole('button', { name: `Page 3 of ${title}` })).toBeVisible()
    await picture(page, 'real-books-person')
  })

  await test.step('its details are corrected, and it is removed with everything that led to it', async () => {
    await page.goto('/books')
    await page.getByRole('button', { name: `More about ${title}` }).click()
    await page.getByRole('menuitem', { name: 'Correct its details' }).click()
    await page.getByLabel('Title').fill(`${title} corrected`)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(cardOf(page, `${title} corrected`)).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: `More about ${title} corrected` }).click()
    await page.getByRole('menuitem', { name: 'Remove it' }).click()
    const removed = page.waitForResponse((response) => response.request().method() === 'DELETE' && response.url().includes('/api/books/'))
    await page.getByRole('dialog').getByRole('button', { name: 'Remove it' }).click()
    expect((await removed).ok()).toBe(true)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(cardOf(page, `${title} corrected`)).toHaveCount(0)
    expect(await read(page, `/campaigns/${campaignId}/pins`)).toEqual([])
    const { passages } = await search(page, WORD)
    expect(passages.filter(({ book }) => book.startsWith(title))).toEqual([])
  })
})

test('an assistant reads the books only while the game master lets it', async ({ page, request, baseURL }) => {
  await signIn(page)
  await add(page)
  await untilItIsRead(page)
  const withdraw = await publishAssistant()
  try {
    const words = { game: 'shadowrun-6e', words: WORD }
    const isOpen = async (access: string) => {
      const { result } = (await (await callTool(request, access, 'search_books', words)).json()) as { result: { isError: boolean } }
      return !result.isError
    }
    const connect = async (books: boolean) => {
      const helper = await assistant(request, baseURL)
      try {
        await page.goto(helper.question)
        const mayRead = page.getByRole('switch', { name: 'It may also read my books' })
        await expect(mayRead).not.toBeChecked()
        if (books) await mayRead.press('Space')
        await picture(page, `real-allow-books-${books}`)
        await page.getByRole('button', { name: 'Allow' }).click()
        await expect(page).toHaveTitle('Back in the assistant')
        return await helper.exchange(helper.answer().get('code') ?? '')
      } finally {
        helper.stop()
      }
    }

    const allowed = await connect(true)
    const { passages } = await ask<{ passages: { book: string; heading: string }[] }>(request, allowed, 'search_books', words)
    expect(passages.find(({ book }) => book === title)?.heading).toBe(WORD)
    await disconnect(page)

    const access = await connect(false)
    expect(await isOpen(access)).toBe(false)
    await page.goto('/ai#assistant')
    const mayRead = page.getByRole('switch', { name: 'Test assistant may read my books' })
    await expect(mayRead).not.toBeChecked()
    const turn = async () => {
      const saved = page.waitForResponse((answer) => answer.request().method() === 'PUT' && answer.url().includes('/api/connections/'))
      await mayRead.press('Space')
      expect((await saved).ok()).toBe(true)
    }
    await turn()
    expect(await isOpen(access)).toBe(true)
    await picture(page, 'real-connection-books')
    await page.reload()
    await expect(mayRead).toBeChecked()
    await turn()
    expect(await isOpen(access)).toBe(false)
  } finally {
    await disconnect(page)
    await withdraw()
  }
})
