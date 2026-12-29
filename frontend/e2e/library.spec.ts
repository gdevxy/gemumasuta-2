import { expect, type Page, test } from '@playwright/test'
import { fillLibrary } from '../src/test/data/manyStories'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

const card = (page: Page, title: string) => page.locator('article', { hasText: title })
const titles = (page: Page) => page.getByRole('main').locator('section:not(:has-text("Ready to play")) article h3').allTextContents()
const finder = (page: Page) => page.getByRole('searchbox', { name: 'Find a story' })
const landed = (page: Page) => expect(page.locator('#landing')).toHaveCount(0)

for (const { name, width, height } of SIZES) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } })

    for (const count of [0, 1, 3, 5, 40]) {
      test(`a library of ${count}`, async ({ page }) => {
        const server = await useFakeApi(page, { stories: count > 3 })
        fillLibrary(server, count)
        if (count > 3) {
          server.played.set('berth-nine', '2026-02-06T19:30:00Z')
          server.played.set('perfect-day', '2026-01-12T19:30:00Z')
          server.pinned.add('nine-saints')
        }
        if (count === 40) server.pinned.add('filled-1').add('filled-0')
        await page.goto('/')
        await landed(page)
        await expect(page.getByRole('heading', { name: 'Ready to play' })).toBeAttached()
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await picture(page, `library-${count}-${name}`)
      })
    }
  })
}

test('the story that was played last stands first, and one step leads back to the table', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/sessions/perfect-day/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await expect.poll(() => server.played.has('perfect-day')).toBe(true)
  const scene = server.sessions.get('perfect-day')?.scenes[1]
  const evening = server.evenings.get('perfect-day')
  if (!scene || !evening) throw new Error('Nothing to play')
  evening.currentSceneId = scene.id

  await page.goto('/')
  const goOn = page.getByRole('region', { name: 'Where you stopped' })
  await expect(goOn).toContainText('The Smile Quota')
  await expect(goOn).toContainText('Played today')
  await expect(goOn).toContainText(scene.name)
  await expect(card(page, 'The Smile Quota')).toHaveCount(1)
  await goOn.getByRole('link', { name: 'The Smile Quota' }).click()
  await expect(page).toHaveURL(/\/sessions\/perfect-day$/)
  await page.goBack()
  await goOn.getByRole('link', { name: 'Go on' }).click()
  await expect(page).toHaveURL(/\/sessions\/perfect-day\/play$/)
})

test('playing is noticed without loading the page again', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/')
  await expect(card(page, 'The Harmon Files')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go on' })).toHaveCount(0)
  await page.getByRole('link', { name: 'The Harmon Files' }).click()
  await page.getByRole('link', { name: 'Stories' }).waitFor()
  await page.evaluate(() => { history.pushState({}, '', '/sessions/berth-nine/play'); dispatchEvent(new PopStateEvent('popstate')) })
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('link', { name: 'Stories' }).click()
  await expect(page.getByRole('region', { name: 'Where you stopped' })).toContainText('The Harmon Files')
})

test('a story that is pinned stands before the others, and the focus goes with it', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/')
  await landed(page)
  const pin = page.getByRole('button', { name: 'Pin The Harmon Files' })
  await expect(pin).toHaveAttribute('aria-pressed', 'false')
  await pin.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('The Harmon Files is pinned')).toBeVisible()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await expect(pin).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Pinned' })).toBeVisible()
  expect((await titles(page))[0]).toBe('The Harmon Files')
  expect(server.pinned.has('harmon')).toBe(true)

  await page.keyboard.press('Enter')
  await expect(pin).toHaveAttribute('aria-pressed', 'false')
  await expect(pin).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Pinned' })).toHaveCount(0)
})

test('a pin that could not be kept is taken back, and says so', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('PUT', /pin$/, 500)
  await page.goto('/')
  await landed(page)
  const pin = page.getByRole('button', { name: 'Pin The Harmon Files' })
  await pin.click()
  await expect(page.getByText("The Harmon Files couldn't be pinned. Try again in a moment.")).toBeVisible()
  await expect(pin).toHaveAttribute('aria-pressed', 'false')
  await pin.click()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
})

test('stories are found by words, whatever their accents, and what was looked for survives going back', async ({ page }) => {
  const server = await useFakeApi(page)
  fillLibrary(server, 20)
  await page.goto('/')
  await landed(page)
  await finder(page).pressSequentially('ecorces')
  await expect.poll(() => titles(page)).toEqual(['Le Moulin à Écorces 3', 'Le Moulin à Écorces 2', 'Le Moulin à Écorces'])
  await expect(page.getByRole('status').filter({ hasText: '3 of 20 stories' })).toBeAttached()
  await expect(finder(page)).toBeFocused()

  await page.getByRole('link', { name: 'Le Moulin à Écorces 2' }).click()
  await expect(page).not.toHaveURL(/find=/)
  await page.goBack()
  await expect(finder(page)).toHaveValue('ecorces')
  await expect.poll(() => titles(page)).toHaveLength(3)
})

test('stories are narrowed to one game, with the ready-made ones, and put in another order', async ({ page }) => {
  const server = await useFakeApi(page)
  fillLibrary(server, 10)
  server.played.set('nine-saints-1', '2026-02-01T20:00:00Z')
  server.played.set('perfect-day', '2026-01-01T20:00:00Z')
  await page.goto('/')
  await landed(page)
  await page.getByRole('radio', { name: /^Draw Steel/ }).check({ force: true })
  await expect(page).toHaveURL(/game=draw-steel/)
  await expect(page.locator('article')).toHaveCount(3)
  await expect(page.locator('article [data-ribbon][data-game="draw-steel"]')).toHaveCount(3)
  await page.getByRole('radio', { name: /^All/ }).check({ force: true })

  await page.getByRole('combobox', { name: 'Order' }).selectOption('Played last')
  expect((await titles(page)).slice(0, 2)).toEqual(['The Bridge of Nine Saints', 'The Smile Quota'])
  await page.getByRole('combobox', { name: 'Order' }).selectOption('By name')
  expect((await titles(page)).slice(0, 3)).toEqual(['The Bridge of Nine Saints', 'Eine Minute vor Mitternacht', 'La biblioteca hundida'])
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Order' })).toHaveValue('name')
})

for (const width of [320, 390, 640, 768, 1024, 1280]) {
  test(`every game can be chosen on a screen ${width} wide, with many stories`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const server = await useFakeApi(page)
    fillLibrary(server, 200)
    await page.goto('/')
    await landed(page)
    await expect(page.getByRole('group', { name: 'Game' }).getByRole('radio')).toHaveCount(6)
    await expectNoSidewaysScroll(page)
    await picture(page, `library-games-${width}`, false)
  })
}

test('when nothing is found, one step brings everything back', async ({ page }) => {
  const server = await useFakeApi(page)
  fillLibrary(server, 9)
  await page.goto('/?game=paranoia-perfect&find=submarine')
  await landed(page)
  await expect(page.getByRole('heading', { name: 'No story like that' })).toBeVisible()
  await picture(page, 'library-nothing-found')
  await page.getByRole('button', { name: 'Show all stories' }).click()
  await expect(finder(page)).toBeFocused()
  await expect(finder(page)).toHaveValue('')
  expect(await titles(page)).toHaveLength(9)
  expect(new URL(page.url()).search).toBe('')
})

test('a few stories need no help to be found', async ({ page }) => {
  fillLibrary(await useFakeApi(page, { stories: false }), 4)
  await page.goto('/')
  await expect(card(page, 'Mandatory Fun')).toBeVisible()
  await expect(finder(page)).toHaveCount(0)
})

test('an older backend shows the same library without pins, evenings and flags it knows nothing about', async ({ page }) => {
  const server = await useFakeApi(page, { keepsLibrary: false })
  fillLibrary(server, 8)
  await page.goto('/?order=played')
  await landed(page)
  await expect(card(page, 'The Harmon Files')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Pin / })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Go on' })).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Order' }).locator('option')).toHaveText(['Newest first', 'By name'])
  await expect(page.locator('article', { hasText: 'Everybody has bread' }).locator('[data-flag]')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('evenings that take long are not waited for, and do not push the page around when they come', async ({ page }) => {
  const server = await useFakeApi(page)
  server.played.set('berth-nine', '2026-02-06T19:30:00Z')
  server.slowDown(/^\/evenings$/, 2500)
  const answered = page.waitForResponse('**/api/evenings')
  await page.goto('/')
  await landed(page)
  await expect(card(page, 'The Bridge of Nine Saints')).toBeVisible()
  const before = await card(page, 'The Bridge of Nine Saints').boundingBox()
  await answered
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  expect(await card(page, 'The Bridge of Nine Saints').boundingBox()).toEqual(before)
  await expect(page.getByRole('link', { name: 'Go on' })).toHaveCount(0)
})

test('two hundred stories are found while typing, and pictures are fetched only where somebody looks', async ({ page }) => {
  const server = await useFakeApi(page)
  fillLibrary(server, 200)
  const pictures: string[] = []
  page.on('request', (request) => { if (request.url().includes('/scenes/')) pictures.push(request.url()) })
  await page.goto('/')
  await landed(page)
  expect(await page.locator('article img').evaluateAll((images) => images.filter((image) => !(image as HTMLImageElement).complete).length)).toBeGreaterThan(50)
  expect(new Set(pictures).size).toBeLessThan(20)
  await finder(page).pressSequentially('glass')
  await expect(card(page, 'Glass Harvest 28')).toBeVisible()
  await expect(card(page, 'Mandatory Fun')).toHaveCount(0)
})

test('the language of a story comes out by name when its card is looked at', async ({ page }) => {
  const server = await useFakeApi(page)
  fillLibrary(server, 6)
  await page.goto('/')
  await landed(page)
  const moulin = card(page, 'Le Moulin à Écorces')
  await expect(moulin.locator('[data-flag="fr"]')).toBeVisible()
  await expect(moulin.getByText('Français')).toHaveCSS('opacity', '0')
  await moulin.hover()
  await expect(moulin.getByText('Français')).toHaveCSS('opacity', '1')
  await picture(page, 'library-language', false)
})
