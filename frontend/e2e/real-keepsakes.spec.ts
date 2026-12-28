import { expect, type Page, test } from '@playwright/test'
import { copySample, picture, removeStory, striped } from './helpers'

test.skip(!process.env.REAL_API, 'Set REAL_API=http://localhost:8080 to run against the real backend')
test.describe.configure({ timeout: 60_000 })
test.use({ actionTimeout: 10_000, contextOptions: { reducedMotion: 'reduce' } })

const TITLE = 'The Harmon Files'
const LINK = 'https://my_band.bandcamp.com/track/rain'

let copied: string | null = null

test.afterEach(async ({ page }) => {
  if (copied) await removeStory(page, copied)
  copied = null
})

const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
/** Nothing counts as shown before the server really sent it. */
const reallyShown = (page: Page, images: string) =>
  expect.poll(() => page.locator(images).first().evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)

test('what a game master brings to a story is there again, at the table and in the library', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  const { campaignId, sessionId } = await copySample(page, 'Berth Nine')
  copied = campaignId
  await expect(page).toHaveURL(new RegExp(sessionId))

  await page.goto(`/campaigns/${campaignId}/people`)
  const players = page.getByRole('region', { name: 'Your players' })
  const name = await players.getByLabel('Name of player 1').inputValue()
  await players.getByLabel(`Add a picture for ${name}`).setInputFiles(await striped(page, 600, 600))
  await expect(players.locator('img[src^="/api/pictures/"]')).toHaveCount(1)
  await players.getByLabel('Name of player 1').fill('Mothwing')
  await saved(page)
  await page.reload()
  await expect(players.getByLabel('Name of player 1')).toHaveValue('Mothwing')
  await reallyShown(page, 'main img[src^="/api/pictures/"]')
  await picture(page, 'real-players')

  await page.goto(`/sessions/${sessionId}`)
  await page.getByRole('link', { name: 'The coast road', exact: true }).first().click()
  await page.getByLabel('Your own picture').setInputFiles(await striped(page, 1600, 900))
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add a piece' }).click()
  await page.getByRole('dialog').getByLabel('Its address, if you have it').fill(LINK)
  await page.getByRole('dialog').getByLabel('Title').fill('Rain on the coast')
  await page.getByRole('dialog').getByRole('button', { name: 'Add it' }).click()
  await saved(page)
  await page.reload()
  await expect(page.getByRole('link', { name: /^Open Rain on the coast/ })).toHaveAttribute('href', LINK)
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeVisible()
  await reallyShown(page, 'main img[src^="/api/pictures/"]')
  await picture(page, 'real-scene-picture', false)

  await page.getByRole('link', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The coast road' }).click()
  await page.getByRole('button', { name: 'Start the fight' }).click()
  const turns = page.getByRole('complementary', { name: 'Who is fighting' })
  await expect(turns).toContainText('Mothwing')
  await reallyShown(page, 'aside img[src^="/api/pictures/"]')
  await picture(page, 'real-fight-with-faces', false)

  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Go on', exact: true })).toHaveAttribute('href', `/sessions/${sessionId}/play`)
  const pin = page.locator(`[data-pin="${campaignId}"]`)
  await pin.click()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(TITLE).first()).toBeVisible()
  await picture(page, 'real-library')
})

test('signing out leaves nothing of a planned story', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page.getByRole('button', { name: /^Your menu/ })).toBeVisible()
  await page.goto('/new')
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await page.getByRole('textbox').first().fill('A secret idea about a frozen man')
  await page.getByRole('button', { name: /^Your menu/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).toBe('[{},{}]')
})
