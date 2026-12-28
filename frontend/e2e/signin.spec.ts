import { expect, test, type Page } from '@playwright/test'
import type { SignInProvider } from '../src/api/contract'
import { waitingPerson } from '../src/test/data/suggestions'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

test('signing in that failed says so', async ({ page }) => {
  await useFakeApi(page)
  await page.route('**/api/me', (route) => route.fulfill({ status: 401, contentType: 'application/problem+json', body: '{"status":401}' }))
  await page.goto('/sign-in?failed')
  await expect(page.getByRole('alert')).toContainText("didn't work")
  await page.goto('/sign-in')
  await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('Discord is offered with its own mark', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/sign-in')
  const discord = page.getByRole('link', { name: 'Sign in with Discord' })
  await expect(discord).toHaveAttribute('href', '/oauth2/authorization/discord')
  await expect(discord.locator('svg path')).toHaveAttribute('fill', '#5865f2')
})

test('a way to sign in this page has never heard of is left out', async ({ page }) => {
  const providers = ['google', 'constructor', 'steam'] as unknown as SignInProvider[]
  await useFakeApi(page, { signedIn: false, signInOptions: { providers, local: false } })
  await page.goto('/sign-in')
  await expect(page.getByRole('link', { name: /^Sign in with/ })).toHaveText(['Sign in with Google'])
})

test('signing in with Google leads back to the page that was asked for', async ({ page }) => {
  const server = await useFakeApi(page, { signedIn: false })
  server.suggestions.set('waiting-person', waitingPerson())
  await page.route('**/oauth2/authorization/google', async (route) => {
    await server.handle('POST', '/sign-in/local', undefined)
    await route.fulfill({ contentType: 'text/html', body: '<script>location.replace("/")</script>' })
  })
  await page.goto('/suggestions/waiting-person')
  await page.getByRole('link', { name: 'Sign in with Google' }).click()
  await expect(page).toHaveURL('/suggestions/waiting-person')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Mira Voss')

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Your stories' })).toBeVisible()
  await expect(page).toHaveURL('/')
})

const ways = (page: Page) => page.getByRole('link', { name: /^Sign in with/ })
const LANDSCAPE = { name: 'landscape', width: 844, height: 390 }
const LAPTOP = { name: 'laptop', width: 1280, height: 720 }
const ALL: SignInProvider[] = ['google', 'github', 'discord']

for (const { name: size, ...viewport } of [...SIZES, LAPTOP, LANDSCAPE]) {
  test.describe(size, () => {
    test.use({ viewport })

    for (const { given, providers, local } of [
      { given: 'all', providers: ALL, local: true },
      { given: 'three', providers: ALL, local: false },
      { given: 'two', providers: ALL.slice(0, 2), local: false },
      { given: 'one', providers: ALL.slice(0, 1), local: false },
      { given: 'only-local', providers: [], local: true },
    ]) {
      test(`the ways in are equal, side by side and in sight: ${given}`, async ({ page }) => {
        await useFakeApi(page, { signedIn: false, signInOptions: { providers, local } })
        await page.goto('/sign-in')
        await expect(page.locator('#landing')).toHaveCount(0)
        await expect(ways(page)).toHaveCount(providers.length)
        const boxes = await ways(page).evaluateAll((links) => links.map((link) => link.getBoundingClientRect()).map(({ top, width, height }) => [top, width, height].map(Math.round).join()))
        expect(new Set(boxes).size).toBeLessThanOrEqual(1)
        for (const way of [...await ways(page).all(), ...(local ? [page.getByRole('button', { name: 'Go on without an account' })] : [])]) await expect(way).toBeInViewport({ ratio: 1 })
        if (size === 'phone') expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0)
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await picture(page, `signin-${given}-${size}`, false)
      })
    }

    test('what went wrong is in sight together with the ways in', async ({ page }) => {
      await useFakeApi(page, { signedIn: false })
      await page.goto('/sign-in?failed')
      await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
      for (const way of await ways(page).all()) await expect(way).toBeInViewport({ ratio: 1 })
      await expectNoSidewaysScroll(page)
      await picture(page, `signin-failed-${size}`, false)
    })
  })
}

test('each way lights up for the mouse and for the keyboard', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/sign-in')
  await expect(page.locator('#landing')).toHaveCount(0)
  const light = (name: string) => page.getByRole('link', { name: `Sign in with ${name}` }).locator('.way-light')
  await expect(light('Google')).toHaveCSS('opacity', '0')
  await page.getByRole('link', { name: 'Sign in with Google' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Sign in with GitHub' })).toBeFocused()
  await expect(light('GitHub')).toHaveCSS('opacity', /^0\.[36]/)
  await picture(page, 'signin-lit-github', false)
  for (const name of ['Google', 'Discord']) {
    await page.getByRole('link', { name: `Sign in with ${name}` }).hover()
    await expect(light(name)).toHaveCSS('opacity', /^0\.[36]/)
    await picture(page, `signin-lit-${name.toLowerCase()}`, false)
  }
})

test('nothing jumps while the ways in are on their way', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/')
  await expect(page.locator('#landing')).toHaveCount(0)
  server.slowDown(/sign-in-options/, 1500)
  await page.getByRole('button', { name: /^Your menu/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByText('One moment')).toBeVisible()
  await picture(page, 'signin-waiting', false)
  await expect(ways(page)).toHaveCount(3)
})
