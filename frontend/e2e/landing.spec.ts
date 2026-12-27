import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { SIZES, STORIES } from './helpers'

const landing = (page: Page) => page.locator('#landing')
const late = (page: Page) => page.getByText('This takes longer than it should.')

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport })

    test('the mark stays while the page loads, and then makes way for it', async ({ page }) => {
      const server = await useFakeApi(page)
      server.slowDown(/^\/campaigns$/, 1200)
      await page.goto('/')
      await expect(landing(page).locator('.full')).toBeVisible()
      await expect(page.getByText('Fetching your stories')).toBeAttached()
      await expect(landing(page)).toBeAttached()
      await expect(page.getByRole('link', { name: 'The Harmon Files' })).toBeVisible()
      await expect(landing(page)).toHaveCount(0)
      await expect(page.locator('header [data-landing-place]')).toBeVisible()
    })
  })
}

test('a page that is ready is not kept waiting', async ({ page }) => {
  await useFakeApi(page)
  await page.addInitScript(() => {
    const seen = window as unknown as { ready: number; gone: number }
    new MutationObserver(() => {
      if (!seen.ready && document.querySelector('main article')) seen.ready = performance.now()
      if (seen.ready && !seen.gone && !document.getElementById('landing')) seen.gone = performance.now()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.goto('/')
  await expect(landing(page)).toHaveCount(0)
  const waited = await page.evaluate(() => {
    const { ready, gone } = window as unknown as { ready: number; gone: number }
    return gone - ready
  })
  expect(waited).toBeGreaterThan(0)
  expect(waited).toBeLessThan(900)
})

test('going from page to page does not bring it back', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/')
  await expect(landing(page)).toHaveCount(0)
  await page.getByRole('link', { name: 'Credits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Credits' })).toBeVisible()
  await expect(landing(page)).toHaveCount(0)
  await page.getByRole('link', { name: 'Stories' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Your stories' })).toBeVisible()
})

test('it is there before any script or stylesheet', async ({ page }) => {
  await useFakeApi(page)
  let arrive = () => {}
  const held = new Promise<void>((resolve) => { arrive = resolve })
  await page.route('**/assets/**', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'commit' })
  await expect(landing(page).locator('.full')).toBeVisible()
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName('first-contentful-paint').length)).toBe(1)
  arrive()
  await expect(page.getByRole('heading', { name: 'Your stories' })).toBeVisible()
})

test('an application that cannot be fetched says so, and can be loaded again', async ({ page }) => {
  await useFakeApi(page)
  await page.route('**/assets/index-*.js', (route) => route.abort())
  await page.goto('/')
  await expect(late(page)).toBeVisible()
  await page.unroute('**/assets/index-*.js')
  await page.getByRole('link', { name: 'Load it again' }).click()
  await expect(page.getByRole('heading', { name: 'Your stories' })).toBeVisible()
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the page says what it needs', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('#landing .now')).toHaveText(/^Gemumasuta needs JavaScript\./)
    await expect(page.locator('#landing .now')).toBeVisible()
  })
})

test.describe('for those who ask for less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('the mark stands still and is complete', async ({ page }) => {
    const server = await useFakeApi(page)
    server.slowDown(/^\/me$/, 1000)
    await page.goto('/')
    await expect(landing(page).locator('.dragon path').first()).toHaveCSS('opacity', '1')
    expect(await landing(page).evaluate((screen) => screen.querySelector('.mark')?.getAnimations({ subtree: true }).filter(({ playState }) => playState === 'running').length)).toBe(0)
    await expect(page.getByRole('heading', { name: 'Your stories' })).toBeVisible()
    await expect(landing(page)).toHaveCount(0)
  })
})

for (const { game, session } of STORIES) {
  test(`the mark leads from ${game} to all stories on a narrow phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await useFakeApi(page)
    await page.goto(`/sessions/${session}`)
    const home = page.getByRole('link', { name: 'Stories', exact: true })
    await expect(home.locator('svg')).toBeInViewport()
    const box = await home.boundingBox()
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44)
    await home.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Your stories' })).toBeVisible()
  })
}

test('a flight that fails does not leave the page covered', async ({ page }) => {
  await useFakeApi(page)
  await page.addInitScript(() => {
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...how) {
      if (this.classList.contains('mark')) throw new Error('No flight today')
      return animate.apply(this, how)
    }
  })
  await page.goto('/')
  await expect(landing(page)).toHaveCount(0)
  await expect(page.locator('header [data-landing-place]')).toBeVisible()
})
