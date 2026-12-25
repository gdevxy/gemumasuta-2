import { expect, test } from '@playwright/test'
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
