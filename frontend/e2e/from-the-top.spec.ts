import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES } from './helpers'

const scenes = (page: Page) => page.getByRole('navigation', { name: 'Scenes' })
const standing = (page: Page) => page.getByRole('region', { name: 'Where you stopped' })

for (const { name: size, ...viewport } of SIZES) {
  for (const { game, session } of STORIES) {
    test(`the opening of ${game} says where the evening stands on a ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      const server = await useFakeApi(page)
      const [, , last] = server.sessions.get(session)?.scenes ?? []
      if (!last) throw new Error('Too few scenes')
      await page.goto(`/sessions/${session}/play`)
      await page.getByRole('button', { name: 'Start the session' }).click()
      await expect(scenes(page)).toBeVisible()
      await expect(standing(page)).toHaveCount(0)

      await scenes(page).getByRole('button').nth(1).click()
      await expect(scenes(page).getByRole('button').nth(1)).toHaveAttribute('aria-current', 'true')
      await scenes(page).getByRole('button', { name: last.name }).click()
      await expect(page.getByRole('heading', { level: 1, name: last.name })).toBeVisible()
      await scenes(page).getByRole('button', { name: 'The opening' }).click()
      await expect(standing(page)).toContainText(last.name)
      await expect(standing(page)).toContainText(/2 of \d+ places visited/)
      await expect(standing(page).getByRole('button', { name: 'Go on playing' })).toBeInViewport({ ratio: 1 })
      await expect(standing(page).getByRole('button', { name: 'Play again from the top' })).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: 'Play again from the top' })).toHaveCount(1)
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `standing-${game}-${size}`, false)

      await standing(page).getByRole('button', { name: 'Go on playing' }).click()
      await expect(page.getByRole('heading', { level: 1, name: last.name })).toBeVisible()
    })
  }
}

test('playing again from the top asks first, and then forgets the evening', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await scenes(page).getByRole('button').nth(1).click()
  await scenes(page).getByRole('button', { name: 'The opening' }).click()
  await page.getByRole('button', { name: 'Play again from the top' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Keep playing' }).click()
  expect(server.evenings.size).toBe(1)
  await page.getByRole('button', { name: 'Play again from the top' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Start again' }).click()
  await expect(page.getByRole('button', { name: 'Start the session' })).toBeVisible()
  expect(server.evenings.size).toBe(0)
})
