import { expect, test } from '@playwright/test'
import type { SignInProvider } from '../src/api/contract'
import { waitingPerson } from '../src/test/data/suggestions'
import { useFakeApi } from './fake'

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
