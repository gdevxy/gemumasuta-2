import { expect, type Locator, type Page, test } from '@playwright/test'
import { additionOf, picturesOf, type TestPassage } from '../src/test/data/books'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, SIZES, STORIES } from './helpers'

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1440, height: 900 }
const SCENE = '/sessions/berth-nine/scenes/scene-floor'

const pdf = (name: string, title = name) => ({ name: `${name}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from(additionOf(title).bytes) })

const field = (page: Page) => page.getByRole('combobox', { name: 'Look it up' })
const reader = (page: Page) => page.getByRole('complementary', { name: 'Your book' })
const sheet = (scope: Page | Locator, name: string) => scope.getByRole('group', { name, exact: true })
const drawn = async (scope: Page | Locator, name: string) => { await expect(sheet(scope, name).locator('canvas')).toBeVisible() }

/** The key the page listens to follows the browser, which may pretend to be on another system than this one. */
const pressLookUp = async (page: Page) => page.keyboard.press((await page.evaluate(() => /mac/i.test(navigator.userAgent))) ? 'Meta+k' : 'Control+k')

async function lookUp(page: Page, words: string) {
  await page.getByRole('button', { name: 'Look it up' }).click()
  await field(page).fill(words)
  await expect(page.getByRole('listbox', { name: 'Found in your books' }).getByRole('option').first()).toBeVisible()
}

async function addFiles(page: Page, files: ReturnType<typeof pdf>[]) {
  await page.locator('input[type=file]').first().setInputFiles(files)
  await page.getByRole('checkbox', { name: /my own cop/ }).check({ force: true })
  await page.getByRole('button', { name: /^Put (it|them) on the shelf$/ }).click()
}

test.describe('sourcebooks', () => {
  test('several books find their place on the shelf', async ({ page }) => {
    const server = await useFakeApi(page, { books: 'none' })
    server.library.pace.pages = 0
    await page.goto('/')
    await page.getByRole('button', { name: /^Your menu/ }).click()
    await page.getByRole('menuitem', { name: 'Sourcebooks' }).click()
    await expect(page.getByRole('heading', { name: 'Never leaf through a rulebook again' })).toBeVisible()

    await page.locator('input[type=file]').setInputFiles([
      pdf('Paranoia_-_Hats_Handbook_(v1.2)', 'Hats'), pdf('dragons-and-their-lawyers-monsters-5e', 'Dragons'), { name: 'holiday.pdf', mimeType: 'application/pdf', buffer: Buffer.from('a picture') },
    ])
    const dialog = page.getByRole('dialog', { name: 'Add 2 books' })
    await expect(dialog.getByText('This is not a PDF.')).toBeVisible()
    const hats = dialog.getByRole('listitem').filter({ hasText: 'Hats' })
    await expect(hats.getByLabel('Game')).toHaveValue('paranoia-perfect')
    await expect(hats.getByLabel('What it is')).toHaveValue('RULES')
    await expect(dialog.getByRole('listitem').filter({ hasText: 'lawyers' }).getByLabel('What it is')).toHaveValue('CREATURES')
    await hats.getByLabel('Title').fill('Hats and Duties')

    const add = dialog.getByRole('button', { name: 'Put them on the shelf' })
    await expect(add).toBeDisabled()
    await dialog.getByRole('checkbox').check({ force: true })
    await expect(add).toBeEnabled()
    await dialog.getByRole('checkbox').uncheck({ force: true })
    await expect(add).toBeDisabled()
    await dialog.getByRole('checkbox').check({ force: true })
    await add.click()

    const shelf = page.getByRole('region', { name: 'Paranoia, Perfect Edition' })
    await expect(shelf.getByRole('link', { name: 'Hats and Duties' })).toBeVisible()
    await expect(shelf.getByText('Getting to know it')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Fifth Edition' }).getByRole('link')).toHaveCount(1)
    await expect(page.getByRole('region', { name: 'On their way' })).toHaveCount(0)
    server.library.pace.pages = 3
    await expect(shelf.getByText('Reading page 3 of 5')).toBeVisible()
    await expect(shelf.getByText(/^Reading/)).toHaveCount(0)
  })

  for (const [size, viewport] of [['phone', PHONE], ['desktop', DESKTOP]] as const) {
    test(`a full shelf says how much is used and how much is free, ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      const server = await useFakeApi(page)
      const [first, ...others] = [...server.library.shelf.values()].map(({ book }) => book)
      for (const book of others) book.size = 0
      if (first) first.size = 2048 * 1024 * 1024 - 100
      await page.goto('/books')
      await expect(page.getByText(/1\.9 GB of 2 GB used\./)).toBeVisible()
      await addFiles(page, [pdf('Tides')])
      await expect(page.getByRole('article', { name: 'Tides' }).getByText('There is not enough room for this book. You have 0 MB left of 2 GB.')).toBeVisible()
      await expectNoSidewaysScroll(page)
    })
  }

  test('a server that does not count the room leaves it unsaid', async ({ page }) => {
    const server = await useFakeApi(page)
    const books = [...server.library.shelf.values()].map(({ book }) => book)
    await page.route('**/api/books', (route) => route.fulfill({ json: { books, most: 40 } }))
    await page.goto('/books')
    await expect(page.getByText(`${books.length} of 40. Visible only to this account.`)).toBeVisible()
  })

  test('the page of all stories leaves books to the menu', async ({ page }) => {
    await useFakeApi(page)
    const shelf = page.waitForResponse('**/api/books')
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Ready to play' })).toBeVisible()
    await expect(page.getByRole('main').getByRole('link', { name: /shelf|books|credits/i })).toHaveCount(0)
    await page.getByRole('button', { name: /^Your menu/ }).click()
    await shelf
    await expect(page.getByRole('menuitem', { name: 'Sourcebooks' })).toBeVisible()
  })

  test('a file can be dropped anywhere', async ({ page }) => {
    await useFakeApi(page)
    await page.goto('/books')
    await expect(page.getByRole('heading', { level: 1, name: 'Sourcebooks' })).toBeVisible()
    const files = await page.evaluateHandle((bytes) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File([new Uint8Array(bytes)], 'Tides.pdf', { type: 'application/pdf' }))
      return transfer
    }, [...additionOf('Tides').bytes])
    await page.dispatchEvent('main', 'dragenter', { dataTransfer: files })
    await expect(page.getByText('Let go here')).toBeVisible()
    await page.dispatchEvent('main', 'drop', { dataTransfer: files })
    await expect(page.getByText('Let go here')).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: 'Add a book' }).getByLabel('Title')).toHaveValue('Tides')
  })

  test('a lost connection is waited for', async ({ page }) => {
    const server = await useFakeApi(page, { books: 'none', pieceSize: 1024 })
    let online = false
    let sent = 0
    await page.route('**/pieces/*', (route) => (online || sent++ < 2 ? route.fallback() : route.abort('internetdisconnected')))
    await page.goto('/books')
    await addFiles(page, [pdf('Tides')])
    const card = page.getByRole('article', { name: 'Tides' })
    await expect(card.getByText('No connection. It goes on by itself.')).toBeVisible()
    await expect(card.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow', '0')
    online = true
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(page.getByRole('link', { name: 'Tides' })).toBeVisible()
    expect(server.library.shelf.size).toBe(1)
  })

  test('sending goes on after a reload, with what is missing', async ({ page }) => {
    await useFakeApi(page, { books: 'none', pieceSize: 1024 })
    const pieces: string[] = []
    let open = false
    await page.route('**/pieces/*', async (route) => {
      const number = route.request().url().split('/').at(-1) ?? ''
      if (!open && Number(number) >= 2) return
      pieces.push(number)
      await route.fallback()
    })
    await page.goto('/books')
    await addFiles(page, [pdf('Tides')])
    await expect.poll(() => pieces).toEqual(['0', '1'])
    open = true
    await page.goto('/')
    await expect(page.getByRole('status').filter({ hasText: 'Tides is on your shelf' })).toBeVisible()
    expect(new Set(pieces).size).toBe(pieces.length)
    await page.goto('/books')
    await expect(page.getByRole('link', { name: 'Tides' })).toBeVisible()
  })

  test('a book on its way can be paused, and left', async ({ page }) => {
    const server = await useFakeApi(page, { books: 'none', pieceSize: 1024 })
    let open = false
    await page.route('**/pieces/*', (route) => (open ? route.fallback() : undefined))
    await page.goto('/books')
    await addFiles(page, [pdf('Tides'), pdf('Ropes')])
    const tides = page.getByRole('article', { name: 'Tides' })
    const ropes = page.getByRole('article', { name: 'Ropes' })
    await expect(ropes.getByText('Next in line')).toBeVisible()
    await tides.getByRole('button', { name: 'Pause Tides' }).click()
    await expect(tides.getByText('Paused')).toBeVisible()
    await ropes.getByRole('button', { name: "Don't add it: Ropes" }).click()
    await page.getByRole('dialog').getByRole('button', { name: "Don't add it" }).click()
    await expect(ropes).toHaveCount(0)
    await expect.poll(() => server.library.uploads.size).toBe(1)
    await page.reload()
    await expect(tides.getByText('Paused')).toBeVisible()
    open = true
    await tides.getByRole('button', { name: 'Go on' }).click()
    await expect(page.getByRole('link', { name: 'Tides' })).toBeVisible()
    expect(server.library.shelf.size).toBe(1)
    expect(server.library.uploads.size).toBe(0)
  })

  test('signing out leaves no book behind in the browser', async ({ page }) => {
    await useFakeApi(page)
    await page.route('**/pieces/*', () => undefined)
    await page.goto('/books')
    await addFiles(page, [pdf('Tides')])
    await expect(page.getByText('On its way', { exact: true })).toBeVisible()
    const kept = () => page.evaluate(() => new Promise<number>((resolve) => {
      const opening = indexedDB.open('gemumasuta-books')
      opening.onsuccess = () => {
        const counting = opening.result.transaction('on-their-way').objectStore('on-their-way').count()
        counting.onsuccess = () => { opening.result.close(); resolve(counting.result) }
      }
    }))
    expect(await kept()).toBe(1)
    await page.getByRole('button', { name: /^Your menu/ }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
    expect(await kept()).toBe(0)
  })

  test('a refused book says why', async ({ page }) => {
    await useFakeApi(page)
    await page.goto('/books')
    const twice = { ...pdf('Tides'), buffer: Buffer.from(additionOf('Tides').bytes) }
    await addFiles(page, [twice])
    await expect(page.getByRole('link', { name: 'Tides' })).toBeVisible()
    await addFiles(page, [twice])
    const card = page.getByRole('article', { name: 'Tides' })
    await expect(card.getByText('This book is on your shelf already.')).toBeVisible()
  })

  test('details are corrected, and a book is removed after a question', async ({ page }) => {
    await useFakeApi(page)
    await page.goto('/books')
    await page.getByRole('button', { name: 'More about Harbour Creatures' }).click()
    await page.getByRole('menuitem', { name: 'Correct its details' }).click()
    await page.getByLabel('Title').fill('Harbour Neighbours')
    await page.getByLabel('Game').selectOption('draw-steel')
    await page.getByRole('button', { name: 'Save' }).click()
    const shelf = page.getByRole('region', { name: 'Draw Steel' })
    await expect(shelf.getByRole('link', { name: 'Harbour Neighbours' })).toBeVisible()
    await shelf.getByRole('button', { name: 'More about Harbour Neighbours' }).click()
    await page.getByRole('menuitem', { name: 'Remove it' }).click()
    const question = page.getByRole('dialog', { name: 'Remove Harbour Neighbours?' })
    await question.getByRole('button', { name: 'Remove it' }).click()
    await expect(shelf.getByRole('link', { name: 'Harbour Neighbours' })).toHaveCount(0)
  })

  test('the shelf is searched by title and by what stands in the books', async ({ page }) => {
    await useFakeApi(page)
    await page.goto('/books')
    await page.getByRole('searchbox', { name: 'Search your shelf' }).fill('grapling')
    const shelf = page.getByRole('region', { name: 'Fifth Edition' })
    await expect(shelf.getByRole('heading', { name: /about “grappling”/ })).toBeVisible()
    await shelf.getByRole('link', { name: /Grappling a sack/ }).click()
    await expect(page).toHaveURL(/book-the-miller-s-handbook\?page=3&q=grappling/)
    await drawn(page, 'Page 1')
    await expect(page.locator('[data-mark]').first()).toBeVisible()
  })

  test('signing out does not wait for the browser to forget the books', async ({ page }) => {
    await page.addInitScript(() => { indexedDB.open = () => new EventTarget() as IDBOpenDBRequest })
    const server = await useFakeApi(page)
    await page.goto('/books')
    await page.getByRole('button', { name: /^Your menu/ }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect.poll(() => server.requests.some(({ path }) => path === '/sign-out')).toBe(true)
    await expect(page.getByRole('button', { name: /^Your menu/ })).toHaveCount(0)
  })

  test('pictures can be read but say that they cannot be searched', async ({ page }) => {
    const server = await useFakeApi(page)
    server.library.place(picturesOf('Maps of Nowhere'))
    await page.goto('/books')
    await expect(page.getByText('Only pictures, so it can be read but not searched')).toBeVisible()
    await page.getByRole('link', { name: 'Maps of Nowhere' }).click()
    await page.getByRole('button', { name: 'Search in this book' }).click()
    await expect(page.getByText(/there are no words to search/)).toBeVisible()
  })

  test('a server that knows nothing about books shows nothing about them', async ({ page }) => {
    await useFakeApi(page, { books: 'unknown' })
    await page.goto('/books')
    await expect(page.getByRole('heading', { name: 'Your stories' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Sourcebooks' })).toHaveCount(0)
    await page.getByRole('button', { name: /^Your menu/ }).click()
    await expect(page.getByRole('menuitem', { name: 'Credits' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Sourcebooks' })).toHaveCount(0)
    await page.goto(SCENE)
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
    await expect(page.getByRole('button', { name: 'Look it up' })).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})

test.describe('looking it up', () => {
  test('a creature that goes on on the next page is found once, and comes into the story from its beginning', async ({ page }) => {
    const server = await useFakeApi(page)
    const pockets = additionOf('Pockets')
    const [first, second, ...others] = pockets.passages
    if (!first || !second) throw new Error('The book is too short')
    const moth = { kind: 'CREATURE', heading: 'Pocket moth', path: ['Things in pockets'] } satisfies Partial<TestPassage>
    server.library.place({ ...pockets, passages: [{ ...first, ...moth, text: 'It eats wool.' }, { ...second, ...moth, text: 'It bites when it is bored.' }, ...others] })
    await page.goto(SCENE)
    await lookUp(page, 'pocket moth')
    const found = page.getByRole('option', { name: /^Pocket moth Creature/ })
    await expect(found).toHaveCount(1)
    await expect(found).toContainText('Pages 1-2')
    await page.keyboard.press('Enter')
    await drawn(reader(page), 'Page 1')
    await page.keyboard.press('Escape')
    await lookUp(page, 'pocket moth')
    const asked = page.waitForRequest((request) => request.method() === 'POST' && /book/.test(request.url()))
    await page.getByRole('option', { name: 'Bring into the story: Pocket moth' }).click()
    expect((await asked).postDataJSON()).toMatchObject({ page: 3 })
  })

  test('needs nothing but the keyboard', async ({ page }) => {
    await useFakeApi(page)
    await page.goto(SCENE)
    await expect(page.getByRole('button', { name: 'Look it up' })).toBeVisible()
    await pressLookUp(page)
    await expect(field(page)).toBeFocused()
    await page.keyboard.type('grapling')
    await expect(page.getByText(/This is what your books say about grappling/)).toBeVisible()
    await expect(page.getByRole('option', { name: /Net mother Creature/ })).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('option', { name: /^Breaking free/ })).toHaveAttribute('aria-selected', 'true')
    await expect(field(page)).toHaveAttribute('aria-activedescendant', await page.getByRole('option', { selected: true }).getAttribute('id') ?? '')
    await page.keyboard.press('Enter')
    await drawn(reader(page), 'Page 5')
    await expect(reader(page).getByRole('region', { name: 'Pages of The Lantern Road' })).toBeFocused()
    await expect(sheet(reader(page), 'Page 5').locator('[data-mark]').first()).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(reader(page)).toHaveCount(0)

    await pressLookUp(page)
    await expect(page.getByRole('option', { name: 'grapling' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveCount(0)
    await expect(page).toHaveURL(SCENE)
  })

  test('works while something is being written, and gives the words back', async ({ page }) => {
    await useFakeApi(page)
    await page.goto(SCENE)
    const where = page.getByRole('textbox', { name: 'Where it is' })
    await where.click()
    await pressLookUp(page)
    await expect(field(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(where).toBeFocused()
  })

  test('only asks the books of the game, and says when they have nothing', async ({ page }) => {
    await useFakeApi(page)
    const asked: string[] = []
    page.on('request', (request) => { if (request.url().includes('/books/search')) asked.push(request.url()) })
    await page.goto('/sessions/nine-saints-1')
    await lookUp(page, 'bridge')
    await expect(page.getByRole('option', { name: /Stone toad/ }).first()).toBeVisible()
    await expect(page.getByRole('option', { name: /Lantern/ })).toHaveCount(0)
    expect(asked.every((url) => url.includes('game=draw-steel'))).toBe(true)
    await field(page).fill('nothing like it')
    await expect(page.getByText('No page says “nothing like it”')).toBeVisible()
  })

  test('loses no letter while the rest of it is still loading', async ({ page }) => {
    await useFakeApi(page)
    let arrive: () => void = () => undefined
    const loaded = new Promise<void>((resolve) => { arrive = resolve })
    await page.route(/assets\/Answers-.*\.js/, async (route) => {
      await loaded
      await route.continue()
    })
    await page.goto(SCENE)
    await expect(page.getByRole('button', { name: 'Look it up' })).toBeVisible()
    await pressLookUp(page)
    await page.keyboard.type('grappling')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveValue('grappling')
    await expect(page.getByRole('option')).toHaveCount(0)
    arrive()
    await drawn(reader(page), 'Page 4')
  })

  test('calls off what is no longer asked', async ({ page }) => {
    await useFakeApi(page)
    const wordsOf = (url: string) => new URL(url).searchParams.get('q')
    await page.route(/books\/search\?.*q=grapp(&|$)/, () => undefined)
    await page.goto(SCENE)
    await page.getByRole('button', { name: 'Look it up' }).click()
    const asked = page.waitForRequest((request) => request.url().includes('/books/search'))
    await field(page).fill('grapp')
    const calledOff = page.waitForEvent('requestfailed')
    expect(wordsOf((await asked).url())).toBe('grapp')
    await field(page).fill('grappling')
    const outdated = await calledOff
    expect(wordsOf(outdated.url())).toBe('grapp')
    expect(outdated.failure()?.errorText).toMatch(/abort|cancel/i)
    await expect(page.getByRole('option', { name: /^Breaking free/ })).toBeVisible()
  })

  test('says that a book is still being read', async ({ page }) => {
    const server = await useFakeApi(page)
    server.library.readUpTo('paranoia-perfect', 3)
    await page.goto('/sessions/perfect-day')
    await lookUp(page, 'form')
    await expect(page.getByText('Forms and How to Fear Them is still being read, so more may turn up.')).toBeVisible()
  })

  test('invites to add books when the game has none', async ({ page }) => {
    await useFakeApi(page, { books: 'none' })
    await page.goto('/sessions/perfect-day')
    await page.getByRole('button', { name: 'Look it up' }).click()
    await page.getByRole('link', { name: 'Add your books' }).click()
    await page.locator('input[type=file]').setInputFiles(pdf('zzz'))
    await expect(page.getByLabel('Game')).toHaveValue('paranoia-perfect')
  })

  test('opens above a person and leaves them where they were', async ({ page }) => {
    await useFakeApi(page)
    await page.setViewportSize(DESKTOP)
    await page.goto('/sessions/berth-nine/play')
    await page.getByRole('button', { name: 'Start the session' }).click()
    await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button').nth(1).click()
    await page.getByRole('complementary', { name: 'At a glance' }).getByRole('button').first().click()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await pressLookUp(page)
    await expect(field(page)).toBeFocused()
    await page.keyboard.type('grappling')
    await page.keyboard.press('Enter')
    await drawn(page, 'Page 4')
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByRole('group', { name: 'Page 4' })).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(1)
  })
})

test.describe('reading', () => {
  test('happens beside the evening, and Space still reads on', async ({ page }) => {
    await useFakeApi(page)
    await page.setViewportSize(DESKTOP)
    await page.goto('/sessions/berth-nine/play')
    await page.getByRole('button', { name: 'Start the session' }).click()
    await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button').nth(1).click()
    await lookUp(page, 'grappling')
    await page.getByRole('option').first().click()
    await drawn(reader(page), 'Page 4')
    const [bar, book, main] = await Promise.all([page.getByRole('banner'), reader(page), page.getByRole('main')].map((one) => one.boundingBox()))
    expect(book?.y).toBeCloseTo((bar?.y ?? 0) + (bar?.height ?? 0), 0)
    expect((main?.x ?? 0) + (main?.width ?? 0)).toBeLessThanOrEqual((book?.x ?? 0) + 1)
    await expectNoSidewaysScroll(page)

    const next = page.getByRole('button', { name: 'Read, next' })
    const before = await page.getByRole('main').innerHTML()
    await expect(next).toBeVisible()
    await page.keyboard.press('Space')
    await expect.poll(() => page.getByRole('main').innerHTML()).not.toBe(before)

    await page.reload()
    await drawn(reader(page), 'Page 4')
  })

  test('finds its way by contents, numbers and words', async ({ page }) => {
    await useFakeApi(page)
    await page.goto('/books/book-the-lantern-road')
    await drawn(page, 'Cover')
    await page.getByRole('button', { name: 'Contents' }).click()
    const contents = page.getByRole('region', { name: 'Contents' })
    await contents.getByRole('button', { name: 'What is in Those you meet' }).click()
    await contents.getByRole('button', { name: /^Lamp eater/ }).click()
    await drawn(page, 'Page 7')
    const number = page.getByRole('textbox', { name: 'Page, of 13' })
    await expect(number).toHaveValue('7')
    await number.fill('2')
    await number.press('Enter')
    await drawn(page, 'Page 2')
    await expect(number).toHaveValue('2')
    await page.getByRole('button', { name: 'Back to page 7' }).click()
    await expect(number).toHaveValue('7')
    await number.fill('99')
    await number.press('Enter')
    await expect(page.getByText('This book has no page 99')).toBeVisible()

    await page.getByRole('button', { name: 'Search in this book' }).click()
    await page.getByRole('searchbox', { name: 'Search in The Lantern Road' }).fill('soup')
    const found = page.getByRole('region', { name: 'Search in this book' })
    await expect(found.getByText('1 place')).toBeVisible()
    await found.getByRole('button', { name: /Lamps lost in a struggle/ }).click()
    await drawn(page, 'Page 6')
    await expect(sheet(page, 'Page 6').locator('[data-mark]')).toBeInViewport()
    await expect(sheet(page, 'Page 6').getByText('A round of soup')).toBeAttached()
    await expect(page).toHaveURL(/page=8/)
  })

  test('chapters with and without parts stand in one line', async ({ page }) => {
    const server = await useFakeApi(page)
    const pockets = additionOf('Pockets')
    server.library.place({ ...pockets, contents: [...pockets.contents, { title: 'Loose threads', page: 5, printed: '3', chapters: [] }] })
    await page.goto('/books')
    await page.getByRole('link', { name: 'Pockets' }).click()
    await page.getByRole('button', { name: 'Contents' }).click()
    const contents = page.getByRole('region', { name: 'Contents' })
    const leftOf = async (title: string) => (await contents.getByText(title, { exact: true }).boundingBox())?.x
    await expect(contents.getByText('Loose threads')).toBeVisible()
    expect(await leftOf('Loose threads')).toBe(await leftOf('Things in pockets'))
  })

  test('says what was looked up, also where another chapter begins on the same page', async ({ page }) => {
    const server = await useFakeApi(page)
    const pockets = additionOf('Pockets')
    server.library.place({ ...pockets, contents: [...pockets.contents, { title: 'Loose threads', page: 5, printed: '3', chapters: [] }] })
    await page.goto(SCENE)
    await lookUp(page, 'biscuit')
    await page.getByRole('option', { name: /^Half a biscuit/ }).click()
    await drawn(reader(page), 'Page 3')
    await expect(reader(page).locator('header')).toContainText('Half a biscuit')
    await expect(reader(page).getByText('Loose threads')).toHaveCount(0)
  })

  test('keeps only the pages near by, and goes on where it stopped', async ({ page }) => {
    const server = await useFakeApi(page)
    await page.goto('/books/book-the-lantern-road')
    await drawn(page, 'Cover')
    for (let turned = 0; turned < 11; turned++) await page.keyboard.press('ArrowRight')
    await expect(page.locator('[data-page="12"] canvas')).toBeInViewport()
    await expect.poll(() => page.locator('[data-page]').count()).toBeLessThanOrEqual(4)
    await expect.poll(() => server.library.bookOf('book-the-lantern-road').place).toBeGreaterThan(9)
    const { place } = server.library.bookOf('book-the-lantern-road')
    await page.goto('/books')
    await expect(page.getByText(/% read$/)).toBeVisible()
    await page.getByRole('link', { name: 'The Lantern Road' }).click()
    await expect(page.locator(`[data-page="${place}"] canvas`)).toBeVisible()
  })

  test('only asks for the parts it needs, and waits for the connection', async ({ page }) => {
    await useFakeApi(page)
    let online = false
    const ranges: string[] = []
    await page.route('**/books/*/file', (route) => {
      ranges.push(route.request().headers().range ?? 'all of it')
      return online ? route.fallback() : route.abort('internetdisconnected')
    })
    await page.goto('/books/book-the-lantern-road')
    await expect(page.getByText(/^No connection. The pages come/)).toBeVisible()
    await expect(page.getByRole('region', { name: /^Pages of/ })).toBeVisible()
    online = true
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await drawn(page, 'Cover')
    await expect(page.getByText(/^No connection/)).toHaveCount(0)
    expect(ranges.every((range) => range.startsWith('bytes='))).toBe(true)
  })

  test('nothing moves while pages arrive', async ({ page }) => {
    await useFakeApi(page)
    await page.goto('/books/book-the-lantern-road?page=9')
    const wanted = page.locator('[data-page="9"]')
    await expect(wanted).toBeVisible()
    const before = await wanted.boundingBox()
    await expect(wanted.locator('canvas')).toBeVisible()
    expect(await wanted.boundingBox()).toEqual(before)
  })

  test('two pages lie side by side where there is room, and grow sharp', async ({ page }) => {
    await useFakeApi(page)
    await page.setViewportSize(DESKTOP)
    await page.goto('/books/book-the-lantern-road?page=4')
    await drawn(page, 'Page 2')
    await page.getByRole('button', { name: 'Two pages side by side' }).click()
    const [left, right] = await Promise.all(['Page 2', 'Page 3'].map((name) => sheet(page, name).boundingBox()))
    expect(left?.y).toBe(right?.y)
    expect((left?.x ?? 0) + (left?.width ?? 0)).toBeCloseTo(right?.x ?? 0, 0)
    await page.getByRole('button', { name: 'Larger' }).click()
    await expect.poll(() => sheet(page, 'Page 2').evaluate((one) => {
      const canvas = one.querySelector('canvas')
      return Math.abs((canvas?.width ?? 0) - one.clientWidth * devicePixelRatio)
    })).toBeLessThanOrEqual(2)
  })

  test('Ctrl and the wheel zoom on the spot under the pointer', async ({ page }) => {
    await useFakeApi(page)
    await page.setViewportSize(DESKTOP)
    await page.goto('/books/book-the-lantern-road?page=4')
    const sought = sheet(page, 'Page 2')
    await drawn(page, 'Page 2')
    const before = await sought.boundingBox()
    if (!before) throw new Error('No page')
    const [x, y] = [before.x + before.width * 0.7, before.y + before.height * 0.4]
    await page.mouse.move(x, y)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -60)
    await page.mouse.wheel(0, -60)
    await page.keyboard.up('Control')
    await expect.poll(async () => (await sought.boundingBox())?.width).toBeGreaterThan(before.width * 1.5)
    const after = await sought.boundingBox()
    if (!after) throw new Error('No page')
    expect((x - after.x) / after.width).toBeCloseTo(0.7, 2)
    expect((y - after.y) / after.height).toBeCloseTo(0.4, 2)
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
  })

  for (const story of STORIES) {
    test(`a scene begins on one line with what stands beside it: ${story.game}`, async ({ page }) => {
      const server = await useFakeApi(page)
      const scenes = server.sessions.get(story.session)?.scenes ?? []
      const [short, long] = ['Quay', 'The long corridor below the old harbour hospital, after midnight']
      scenes.slice(0, 2).forEach((scene, index) => { scene.name = index === 0 ? short : long })
      await page.setViewportSize({ width: 1024, height: 800 })
      await page.goto(`/sessions/${story.session}/play`)
      await page.getByRole('button', { name: 'Start the session' }).click()
      const expectOneLine = async () => {
        for (const name of [short, long]) {
          await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name }).click()
          const title = page.getByRole('heading', { level: 1, name })
          const beside = page.getByRole('complementary', { name: 'At a glance' }).locator('> *').first()
          await expect.poll(async () => Math.abs(((await title.boundingBox())?.y ?? 0) - ((await beside.boundingBox())?.y ?? 99))).toBeLessThan(2)
        }
      }
      await expectOneLine()
      await page.setViewportSize(DESKTOP)
      await lookUp(page, 'grappling')
      await page.keyboard.press('Enter')
      await drawn(reader(page), await reader(page).locator('[data-page]').first().getAttribute('aria-label') ?? '')
      await expectOneLine()
    })
  }

  test('the width of the book can be changed with the keyboard', async ({ page }) => {
    await useFakeApi(page)
    await page.setViewportSize(DESKTOP)
    await page.goto(SCENE)
    await lookUp(page, 'grappling')
    await page.getByRole('option').first().click()
    const edge = page.getByRole('separator', { name: 'Width of the book' })
    const before = Number(await edge.getAttribute('aria-valuenow'))
    await edge.focus()
    await page.keyboard.press('ArrowLeft')
    await expect(edge).toHaveAttribute('aria-valuenow', String(before + 32))
    await page.reload()
    await expect(edge).toHaveAttribute('aria-valuenow', String(before + 32))
  })

  test('covers a phone, with one tap or the way back of the phone', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await useFakeApi(page)
    await page.goto(SCENE)
    await lookUp(page, 'grappling')
    await page.getByRole('option').first().click()
    await drawn(page, 'Page 4')
    await expect(page.getByRole('dialog', { name: 'The Lantern Road' })).toBeVisible()
    await expectNoSidewaysScroll(page)
    await expectComfortableTargets(page)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(SCENE)

    await lookUp(page, 'grappling')
    await page.getByRole('option').first().click()
    await drawn(page, 'Page 4')
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(SCENE)
  })
})

test('pages are kept at hand in the evening, the fight and the scene', async ({ page }) => {
  await useFakeApi(page)
  await page.setViewportSize(DESKTOP)
  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The coast road' }).click()
  await lookUp(page, 'grappling')
  await page.getByRole('option').first().click()
  await drawn(reader(page), 'Page 4')
  const pin = reader(page).getByRole('button', { name: 'Keep this page at hand' })
  await pin.click()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await reader(page).getByRole('button', { name: 'Close the book' }).click()

  const pins = page.getByRole('region', { name: 'Pages at hand' })
  await expect(pins.getByRole('button', { name: /^Grappling Page 4/ })).toBeVisible()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  await expect(page).toHaveURL(/fight/)
  await pins.getByRole('button', { name: /^Grappling Page 4/ }).click()
  await drawn(reader(page), 'Page 4')
  await reader(page).getByRole('button', { name: 'Close the book' }).click()

  await page.goto(SCENE)
  await pins.getByRole('button', { name: 'Put away Grappling' }).click()
  await expect(pins).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(pins.getByRole('button', { name: /^Grappling/ })).toBeVisible()
})

for (const { name, ...size } of [...SIZES, { name: 'small phone', width: 340, height: 660 }]) {
  test.describe(name, () => {
    test.use({ viewport: size })

    const fits = async (page: Page) => { await expectNoSidewaysScroll(page); await expectComfortableTargets(page) }

    test('the shelf and what is added to it fit', async ({ page }) => {
      await useFakeApi(page)
      await page.goto('/books')
      await expect(page.getByRole('heading', { level: 1, name: 'Sourcebooks' })).toBeVisible()
      await fits(page)
      await page.locator('input[type=file]').first().setInputFiles([pdf('Tides and Everything That Comes With Them Every Evening'), pdf('Ropes')])
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      expect(await dialog.evaluate((one) => one.scrollWidth - one.clientWidth)).toBeLessThanOrEqual(0)
      await fits(page)
    })

    test('an open book fits', async ({ page }) => {
      await useFakeApi(page)
      await page.goto('/books/book-the-lantern-road?page=6&q=grappling')
      await drawn(page, 'Page 4')
      await fits(page)
    })

    for (const story of STORIES) {
      test(`looking something up fits in a story of ${story.game}`, async ({ page }) => {
        const server = await useFakeApi(page)
        server.library.readUpTo('fifth-edition', 4)
        await page.goto(`/sessions/${story.session}/scenes/${story.scene}`)
        await expect(page.getByRole('button', { name: 'Look it up' })).toBeVisible()
        await fits(page)
        await lookUp(page, 'grappling')
        await fits(page)
      })
    }
  })
}
