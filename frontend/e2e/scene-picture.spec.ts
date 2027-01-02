import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import type { FakeServer } from '../src/test/server'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES, striped } from './helpers'

/** Any painted place will do as something a game master had made. */
const BROUGHT = 'public/scenes/forest/day-autumn-clear.avif'
const FLOOR = '/sessions/berth-nine/scenes/scene-floor'
const floorOf = (server: FakeServer) => server.sessions.get('berth-nine')?.scenes.find(({ id }) => id === 'scene-floor')

const looks = (page: Page) => page.getByRole('group', { name: 'What it looks like' })
const mood = (page: Page, name: string) => looks(page).getByRole('radio', { name, exact: true })
const backdrop = (page: Page) => page.locator('main > [aria-hidden] img').first()

const open = async (page: Page, path: string) => {
  await page.goto(path)
  await expect(page.locator('#landing')).toHaveCount(0)
}

const bringIn = async (page: Page, width = 1600, height = 900) => {
  await looks(page).getByLabel(/Your own picture|Replace/).setInputFiles(await striped(page, width, height))
  await expect(looks(page).getByRole('button', { name: 'Remove' })).toBeVisible()
}

/** Lets a file go where the mouse is, as a browser does. */
const drop = async (page: Page, onto: string) => {
  const { buffer, name, mimeType } = await striped(page, 1600, 900)
  const files = await page.evaluateHandle(([bytes, title, type]) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([new Uint8Array(bytes)], title, { type }))
    return transfer
  }, [[...buffer], name, mimeType] as const)
  await page.dispatchEvent(onto, 'dragenter', { dataTransfer: files })
  return () => page.dispatchEvent(onto, 'drop', { dataTransfer: files })
}

test('a picture of their own is shown wherever the scene is, until it is taken away', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  await expect(mood(page, 'Industrial')).toBeChecked()
  await bringIn(page)
  await expect.poll(() => floorOf(server)?.pictureId).toMatch(/picture/)
  const address = `/api/pictures/${floorOf(server)?.pictureId}`
  await expect(backdrop(page)).toHaveAttribute('src', address)
  await expect(looks(page).getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(looks(page).getByText('Time of day')).toHaveCount(0)

  await page.getByRole('link', { name: 'Back to the script' }).click()
  await expect(page.locator(`[data-scene=scene-floor] img[src="${address}"]`)).toBeVisible()
  await page.getByRole('link', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name: 'Start the session' }).click()
  await expect(page.locator(`main button img[src="${address}"]`).first()).toBeAttached()

  await page.goto(FLOOR)
  await looks(page).getByRole('button', { name: 'Remove' }).click()
  await expect(looks(page).getByLabel('Your own picture')).toBeFocused()
  await expect.poll(() => floorOf(server)?.pictureId).toBeNull()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => `/api/pictures/${floorOf(server)?.pictureId}`).toBe(address)
})

test('choosing one of our pictures puts their own away, and can be undone', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  await bringIn(page)
  await expect.poll(() => floorOf(server)?.pictureId).toMatch(/picture/)
  const mine = floorOf(server)?.pictureId

  await mood(page, 'Clinical').check({ force: true })
  await expect.poll(() => floorOf(server)).toMatchObject({ mood: 'CLINICAL', pictureId: null })
  await expect(mood(page, 'Clinical')).toBeChecked()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => floorOf(server)).toMatchObject({ mood: 'INDUSTRIAL', pictureId: mine })
})

test('words typed while a picture arrives are kept', async ({ page }) => {
  const server = await useFakeApi(page)
  server.slowDown(/\/pictures$/, 1500)
  await page.goto(FLOOR)
  await looks(page).getByLabel('Your own picture').setInputFiles(await striped(page, 1600, 900))
  await expect(looks(page).getByText('Bringing it in')).toBeVisible()
  await page.getByLabel('Where it is').fill('Behind the ice machine')
  await expect.poll(() => floorOf(server)?.pictureId).toMatch(/picture/)
  expect(floorOf(server)?.place).toBe('Behind the ice machine')
  await expect(page.getByLabel('Where it is')).toBeFocused()
})

test('a picture arrives on a page that is never idle', async ({ page }) => {
  /** Chrome encodes a canvas of the page only once the page has nothing else to do. */
  await page.addInitScript(() => { HTMLCanvasElement.prototype.toBlob = () => undefined })
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  await bringIn(page)
  await expect.poll(() => floorOf(server)?.pictureId).toMatch(/picture/)
})

test('a picture is dropped onto its place, and nowhere else', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  const missed = await drop(page, 'h1')
  await expect(looks(page).getByText('Let go here')).toBeVisible()
  await missed()
  await expect(looks(page).getByText('Let go here')).toHaveCount(0)
  expect(server.pictures.size).toBe(0)

  await (await drop(page, '[role=group] label:has(input[type=file]):has(> .font-display)'))()
  await expect.poll(() => floorOf(server)?.pictureId).toMatch(/picture/)
})

test('the description is made from the newest words', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(FLOOR)
  await page.getByLabel('Where it is').fill('Behind the ice machine')
  await looks(page).getByRole('button', { name: 'Copy the description' }).click()
  await expect(page.getByText('Description copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Behind the ice machine')
  expect(floorOf(server)?.place).toBe('Behind the ice machine')
})

test('something that is no picture, or is refused, changes nothing', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  const input = looks(page).getByLabel('Your own picture')
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a picture') })
  await expect(page.getByText("This picture can't be opened.")).toBeVisible()
  server.fail('POST', /pictures/, 422, { detail: 'This story already has 200 pictures of places.' })
  await input.setInputFiles(await striped(page, 1600, 900))
  await expect(page.getByText('This story already has 200 pictures of places.')).toBeVisible()
  expect(floorOf(server)?.pictureId).toBeNull()
  await expect(mood(page, 'Industrial')).toBeChecked()
})

test('a server that cannot keep the picture yet is not believed', async ({ page }) => {
  await useFakeApi(page, { scenePictures: false })
  await page.goto(FLOOR)
  await looks(page).getByLabel('Your own picture').setInputFiles(await striped(page, 1600, 900))
  await expect(looks(page).getByRole('alert')).toContainText('Your picture was not kept')
  await expect(looks(page).getByLabel('Your own picture')).toBeAttached()
  await expect(mood(page, 'Industrial')).toBeChecked()
})

test('nothing is cut from a picture, whatever its shape', async ({ page }) => {
  await useFakeApi(page)
  await page.goto(FLOOR)
  for (const [width, height] of [[1600, 900], [900, 1600], [2400, 600], [40, 30]] as const) {
    await bringIn(page, width, height)
    const whole = looks(page).locator('img').nth(width / height > 16 / 9 ? 1 : 0)
    await expect.poll(() => whole.evaluate((image: HTMLImageElement) => image.naturalWidth / image.naturalHeight)).toBeCloseTo(width / height, 1)
    await expect(whole).toHaveCSS('object-fit', 'contain')
  }
})

/** The hardest pictures to write on: white with black and coloured shapes, as bright and busy as can be, and nearly black. */
const difficult = (page: Page, kind: 'bright' | 'busy' | 'dark') => page.evaluate(async (of) => {
  const canvas = new OffscreenCanvas(1600, 900)
  const brush = canvas.getContext('2d')
  if (!brush) return []
  brush.fillStyle = { bright: '#ffffff', busy: '#fff6d8', dark: '#07090d' }[of]
  brush.fillRect(0, 0, 1600, 900)
  if (of === 'busy') {
    const colors = ['#111111', '#e4212f', '#1c6be0', '#ffd400', '#0c9b4e', '#ffffff']
    for (let index = 0; index < 700; index += 1) {
      brush.fillStyle = colors[index % colors.length] ?? '#111111'
      brush.fillRect((index * 397) % 1600, (index * 211) % 900, 30 + (index % 7) * 14, 20 + (index % 5) * 16)
    }
  }
  return [...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer())]
}, kind).then((bytes) => ({ name: `${kind}.png`, mimeType: 'image/png', buffer: Buffer.from(bytes) }))

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } })

    for (const { game, session, scene } of STORIES) {
      test(`the looks of a scene in ${game}`, async ({ page }) => {
        test.slow()
        await useFakeApi(page)
        await open(page, `/sessions/${session}/scenes/${scene}`)
        await looks(page).scrollIntoViewIfNeeded()
        await looks(page).screenshot({ path: `test-results/pictures/scene-picture-${game}-${size}-none.png` })
        await expectComfortableTargets(page)
        for (const kind of ['dark', 'bright', 'busy'] as const) {
          await looks(page).getByLabel(/Your own picture|Replace/).setInputFiles(await difficult(page, kind))
          await expect(looks(page).getByRole('button', { name: 'Remove' })).toBeVisible()
          await expect(looks(page).getByText('Bringing it in')).toHaveCount(0)
          await page.getByRole('status').getByText('Undo').waitFor({ state: 'detached' })
          await page.evaluate(() => window.scrollTo(0, 0))
          await picture(page, `scene-picture-${game}-${size}-${kind}`, false)
        }
        await looks(page).getByLabel('Replace').setInputFiles(BROUGHT)
        await expect(looks(page).getByText('Bringing it in')).toHaveCount(0)
        await expect(page.getByText('Saving')).toHaveCount(0)
        await picture(page, `scene-picture-${game}-${size}-page`, false)
        await looks(page).screenshot({ path: `test-results/pictures/scene-picture-${game}-${size}-own.png` })
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await page.evaluate(() => window.scrollTo(0, 0))
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
        expect(violations.filter(({ impact }) => impact === 'serious' || impact === 'critical').map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join()}`)).toEqual([])

        await open(page, `/sessions/${session}`)
        await expect(page.locator('[data-scene] img[src^="/api/pictures/"]')).toBeAttached()
        await page.locator('[data-scene]', { has: page.locator('img[src^="/api/pictures/"]') }).screenshot({ path: `test-results/pictures/scene-picture-${game}-${size}-card.png` })
        await open(page, `/sessions/${session}/play`)
        await page.getByRole('button', { name: 'Start the session' }).click()
        await page.locator('nav[aria-label=Scenes] button:has(img[src^="/api/pictures/"])').click()
        await expect(page.locator('main h1, main h2').first()).toBeVisible()
        await picture(page, `scene-picture-${game}-${size}-play`, false)
      })
    }
  })
}
