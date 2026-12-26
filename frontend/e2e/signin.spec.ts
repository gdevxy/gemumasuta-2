import { expect, test } from '@playwright/test'
import { waitingPerson } from '../src/test/data/suggestions'
import { useFakeApi } from './fake'

test('someone who is not invited is told what to do', async ({ page }) => {
  await useFakeApi(page)
  await page.route('**/api/me', (route) => route.fulfill({ status: 401, contentType: 'application/problem+json', body: '{"status":401}' }))
  await page.goto('/sign-in?not-invited')
  await expect(page.getByRole('alert')).toContainText('not invited yet')
  await page.goto('/sign-in?failed')
  await expect(page.getByRole('alert')).toContainText("didn't work")
  await page.goto('/sign-in')
  await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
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
