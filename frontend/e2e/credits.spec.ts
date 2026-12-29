import { expect, test } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectNoSidewaysScroll, picture } from './helpers'

test('whoever made the games is named, one step from the menu', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/')
  await page.getByRole('button', { name: /^Your menu/ }).click()
  await page.getByRole('menuitem', { name: 'Credits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Credits' })).toBeVisible()
  await expect(page.getByText('System Reference Document 5.2.1')).toBeVisible()
  await expect(page.getByText('DRAW STEEL Creator License')).toBeVisible()
  await expect(page.getByText('Gemumasuta brings no rulebooks of its own.')).toBeVisible()
  await expect(page.getByText('No other game master can open them, or learns that they are yours.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Every game' })).toContainText('Sofia Sans, M PLUS Rounded 1c, Alegreya, Alegreya Sans, Grenze, Castoro and Ibarra Real Nova by their project authors, under the SIL Open Font License')
  await expect(page.getByText(/^Pages are shown with PDF.js/)).toBeVisible()
  await expect(page.getByText(/^The names and marks of .*GitHub and Discord belong to their owners/)).toBeVisible()
})

test('the credits need somebody who is signed in, and are there right after', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/credits')
  await expect(page).toHaveURL('/sign-in')
  await expect(page.getByRole('link', { name: 'Terms' })).toBeVisible()
  await expect(page.getByText('Credits')).toHaveCount(0)
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page).toHaveURL('/credits')
  await expect(page.getByRole('heading', { level: 1, name: 'Credits' })).toBeVisible()
})

test('the source is offered with its licence', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/credits')
  const source = page.getByRole('region', { name: 'Source' })
  await expect(source).toContainText('GNU Affero General Public License')
  await expect(source.getByRole('link', { name: 'github.com/gdevxy/gemumasuta-app' })).toHaveAttribute('href', 'https://github.com/gdevxy/gemumasuta-app')
})

for (const path of ['/credits', '/privacy', '/terms']) {
  test(`the source on ${path} is recognised by its mark`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await useFakeApi(page)
    await page.goto(path)
    const source = page.getByRole('link', { name: 'github.com/gdevxy/gemumasuta-app' })
    await expect(source.locator('[data-brand="github"]')).toBeVisible()
    await expectNoSidewaysScroll(page)
    await source.scrollIntoViewIfNeeded()
    await picture(page, `source-${path.slice(1)}`, false)
  })
}
