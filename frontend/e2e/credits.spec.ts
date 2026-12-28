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
  await expect(page.getByText(/^The names and marks of .*GitHub and Discord belong to their owners/)).toBeVisible()
})

test('the source is offered to everybody, with its licence', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/credits')
  const source = page.getByRole('region', { name: 'Source' })
  await expect(source).toContainText('GNU Affero General Public License')
  await expect(source.getByRole('link', { name: 'github.com/gdevxy/gemumasuta-2' })).toHaveAttribute('href', 'https://github.com/gdevxy/gemumasuta-2')
})
