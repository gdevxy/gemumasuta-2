import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { STORIES } from './helpers'

const home = (page: Page) => page.getByRole('link', { name: 'Stories', exact: true })
const awake = (page: Page) => page.locator('.awake')
const ROUND = 5_000
const LONGEST_SLEEP = 42_000

/** Opens a page whose timers only run when a test lets them. */
const arrive = async (page: Page, path: string) => {
  await page.clock.install()
  await page.goto(path)
  await expect(async () => {
    await page.clock.runFor(300)
    await expect(page.locator('#landing')).toHaveCount(0, { timeout: 100 })
  }).toPass()
}

/** How often the mark woke by itself while this time went by. */
const wokenIn = async (page: Page, seconds: number) => {
  let times = 0
  for (let second = 0; second < seconds; second += 2) {
    await page.clock.runFor(2_000)
    times += await page.locator('.dimmed').count()
  }
  return times
}

test('the mark wakes under the pointer, and rests once its round is over', async ({ page }) => {
  await useFakeApi(page)
  await arrive(page, '/sessions/berth-nine')
  const before = await home(page).boundingBox()
  await home(page).hover()
  await expect(awake(page)).toHaveCount(1)
  expect(await home(page).boundingBox()).toEqual(before)
  await page.clock.runFor(ROUND)
  await expect(awake(page)).toHaveCount(1)
  await page.mouse.move(700, 600)
  await expect(awake(page)).toHaveCount(1)
  await page.clock.runFor(ROUND)
  await expect(awake(page)).toHaveCount(0)
})

test('the mark wakes when it is reached by keyboard', async ({ page }) => {
  await useFakeApi(page)
  await arrive(page, '/sessions/berth-nine')
  await page.keyboard.press('Tab')
  await expect(home(page)).toBeFocused()
  await expect(awake(page)).toHaveCount(1)
  await page.clock.runFor(ROUND)
  await expect(awake(page)).toHaveCount(0)
})

test('now and then the mark wakes by itself', async ({ page }) => {
  await useFakeApi(page)
  await arrive(page, '/')
  await expect(awake(page)).toHaveCount(0)
  expect(await wokenIn(page, LONGEST_SLEEP / 1000 + 4)).toBeGreaterThan(0)
})

test('while the GM plays, the mark wakes only for whoever points at it', async ({ page }) => {
  await useFakeApi(page)
  await arrive(page, '/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await expect(page.getByRole('navigation', { name: 'Scenes' })).toBeVisible()
  expect(await wokenIn(page, 2 * LONGEST_SLEEP / 1000)).toBe(0)
  await home(page).hover()
  await expect(awake(page)).toHaveCount(1)
})

test('signing in, the full mark wakes with its name', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await arrive(page, '/sign-in')
  await page.getByRole('heading', { name: 'Gemumasuta' }).hover()
  await expect(awake(page).locator('.dragon path').nth(5)).toBeAttached()
})

for (const { game, title, campaign } of STORIES) {
  test(`waiting for ${game} shows the mark of the loading screen`, async ({ page }) => {
    const server = await useFakeApi(page)
    await page.goto('/')
    await expect(page.locator('#landing')).toHaveCount(0)
    server.slowDown(new RegExp(`^/campaigns/${campaign}$`), 1500)
    await page.getByRole('link', { name: title }).click()
    await expect(page.getByRole('status').locator('.burning')).toBeVisible()
    const burning = await page.locator('.burning').evaluate((mark) => new Set(mark.getAnimations({ subtree: true }).map((animation) => (animation as CSSAnimation).animationName)).size)
    expect(burning).toBeGreaterThan(8)
    await expect(page.locator('main h1')).toBeVisible()
  })
}

test.describe('for those who ask for less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('the mark stays still', async ({ page }) => {
    await useFakeApi(page)
    await arrive(page, '/sessions/berth-nine')
    await home(page).hover()
    await page.keyboard.press('Tab')
    expect(await wokenIn(page, LONGEST_SLEEP / 1000 + 4)).toBe(0)
    await expect(awake(page)).toHaveCount(0)
  })
})
