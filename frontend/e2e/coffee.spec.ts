import { expect, type Page, test } from '@playwright/test'
import { fillLibrary } from '../src/test/data/manyStories'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

const COFFEE = 'https://buymeacoffee.com/gdevxy'

const closing = (page: Page) => page.getByRole('main').getByRole('link', { name: 'Buy me a coffee' })

for (const { name, ...viewport } of [{ name: 'small', width: 320, height: 640 }, ...SIZES]) {
  test(`a coffee can be offered below the stories on a ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await useFakeApi(page)
    await page.goto('/')
    await expect(closing(page)).toHaveAttribute('href', COFFEE)
    await expect(closing(page)).toHaveAttribute('target', '_blank')
    await expect(page.locator('#landing')).toHaveCount(0)
    await expectNoSidewaysScroll(page)
    await expectComfortableTargets(page)
    await closing(page).scrollIntoViewIfNeeded()
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await picture(page, `coffee-${name}`, false)
  })
}

test('nobody is asked for a coffee before they have a story', async ({ page }) => {
  const server = await useFakeApi(page, { stories: false })
  fillLibrary(server, 0)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Ready to play' })).toBeVisible()
  await expect(closing(page)).toHaveCount(0)
})

test('the menu offers a coffee on every page', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/credits')
  await page.getByRole('button', { name: /^Your menu/ }).click()
  const entry = page.getByRole('menuitem', { name: 'Buy me a coffee' })
  await expect(entry).toHaveAttribute('href', COFFEE)
  await expect(entry).toHaveAttribute('target', '_blank')
})
