import { expect, test } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES } from './helpers'

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport })

    test('the menu says who is here and leads to everything about them', async ({ page }) => {
      await useFakeApi(page)
      await page.goto('/')
      await page.getByRole('button', { name: 'Your menu, Robin' }).click()
      const menu = page.getByRole('menu')
      await expect(menu).toContainText('robin@example.org')
      await expect(menu.getByRole('menuitem')).toHaveText([/^Profile$/, /^Sourcebooks$/, /^AI/, /^Credits$/, /^Buy me a coffee$/, /^Sign out$/])
      await expect(menu.getByRole('menuitem', { name: /^AI/ })).toContainText('Paints and writes with Gemini')
      await expect(menu.getByRole('menuitem', { name: 'Credits' })).toBeVisible()
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `menu-${size}`, false)

      await menu.getByRole('menuitem', { name: 'Profile, you play in English' }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Robin' })).toBeVisible()
      await expect(menu).toBeHidden()
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `profile-${size}`)
    })

    for (const { game, session } of STORIES) {
      test(`the menu wears the face of ${game}`, async ({ page }) => {
        await useFakeApi(page)
        await page.goto(`/sessions/${session}`)
        await page.getByRole('button', { name: 'Your menu, Robin' }).click()
        await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeInViewport()
        await expectNoSidewaysScroll(page)
        await picture(page, `menu-${game}-${size}`, false)
      })
    }
  })
}

test('a name and a vignette are kept', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  await page.getByLabel('Your name').fill('Vader')
  await page.getByLabel('Your name').press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Vader' })).toBeVisible()
  await page.getByText('The dungeon').click()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
  await expect.poll(() => server.requests.filter(({ method }) => method === 'PUT')).toHaveLength(2)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Vader' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
})

test('a name being typed survives the saving of a vignette', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  server.slowDown(/^\/me$/, 600)
  const saved = page.waitForResponse((response) => response.request().method() === 'PUT')
  await page.getByText('The dungeon').click()
  await page.getByLabel('Your name').fill('Vader')
  await saved
  await page.getByLabel('Your name').press('Enter')
  await expect.poll(() => server.requests.filter(({ method }) => method === 'PUT').at(-1)?.body).toMatchObject({ name: 'Vader', vignette: 'DUNGEON' })
  await expect(page.getByLabel('Your name')).toHaveValue('Vader')
  await expect(page.getByRole('heading', { level: 1, name: 'Vader' })).toBeVisible()
})

test('a name that was given up stays given up when something else is chosen right after it', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  await page.getByLabel('Your name').fill('Vader')
  await page.getByLabel('Your name').press('Enter')
  await expect(page.getByRole('button', { name: 'Your menu, Vader' })).toBeVisible()

  server.slowDown(/^\/me$/, 200)
  await page.getByLabel('Your name').fill('')
  await page.getByText('The dungeon').click()
  await expect.poll(() => server.requests.filter(({ method }) => method === 'PUT')).toHaveLength(3)
  await expect(page.getByRole('heading', { level: 1, name: 'Robin' })).toBeVisible()
  await expect(page.getByLabel('Your name')).toHaveValue('Robin')
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Robin' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
})

test('a look that is not saved goes back to what it was', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  await page.getByText('The dungeon').click()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
  server.fail('PUT', /^\/me$/, 500)
  await page.getByText('The tavern').click()
  await expect(page.getByText(/^Not saved/)).toBeVisible()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
})

test('a name that is not saved says so, even when something else is chosen right after it', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  server.slowDown(/^\/me$/, 200)
  server.fail('PUT', /^\/me$/, 500)
  await page.getByLabel('Your name').fill('Vader')
  await page.getByText('The dungeon').click()
  await expect(page.getByText(/^Not saved/)).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Robin' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
})

test('signing out and in again starts in the menu, with the keyboard alone', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/privacy')
  await page.getByRole('button', { name: /^Your menu/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: /^Profile/ })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeFocused()
  await page.keyboard.press('Enter')
  await page.getByRole('link', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Go on without an account' })).toBeVisible()
})

test('a name that is not saved stays in the field, to be tried again', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  server.fail('PUT', /^\/me$/, 500)
  await page.getByLabel('Your name').fill('Vader')
  await page.getByLabel('Your name').press('Enter')
  await expect(page.getByText(/^Not saved/)).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Robin' })).toBeVisible()
  await expect(page.getByLabel('Your name')).toHaveValue('Vader')
})
