import { expect, test } from '@playwright/test'
import { useFakeApi } from './fake'

test('whoever made the games is named, also before signing in', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/')
  await page.getByRole('link', { name: 'Credits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Credits' })).toBeVisible()
  await expect(page.getByText('System Reference Document 5.2.1')).toBeVisible()
  await expect(page.getByText('DRAW STEEL Creator License')).toBeVisible()
  await expect(page.getByText('Gemumasuta brings no rulebooks of its own.')).toBeVisible()
  await expect(page.getByText('Only you can open them, and nobody else learns that they are yours.')).toBeVisible()
  await expect(page.getByText(/^Pages are shown with PDF.js/)).toBeVisible()
})
