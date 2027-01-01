import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import type { ConnectedSignIn } from '../src/api/contract'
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

const WITH_PICTURES: ConnectedSignIn[] = [
  { provider: 'google', name: 'Robin', email: 'robin@example.org', since: '2026-03-02T18:00:00Z', picture: 'face-google' },
  { provider: 'github', name: 'Robin', email: null, since: '2026-04-02T18:00:00Z', picture: null },
  { provider: 'discord', name: 'Robin', email: null, since: '2026-05-02T18:00:00Z', picture: 'face-discord' },
]

const FACE = readFileSync(new URL('face.jpg', import.meta.url))

const servePictures = (page: Page) => page.route('**/api/me/pictures/*', (route) => route.fulfill({ contentType: 'image/jpeg', body: FACE }))

const pictureOf = (page: Page, id: string) => page.locator(`img[src="/api/me/pictures/${id}"]`)
const mine = (page: Page) => page.getByRole('button', { name: 'Your menu, Robin' })

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport })

    test('a picture of an account looks right wherever it is shown', async ({ page }) => {
      await useFakeApi(page, { signIns: WITH_PICTURES })
      await servePictures(page)
      await page.goto('/profile')
      await page.getByText('From Google').click()
      await expect(mine(page).locator('img[src="/api/me/pictures/face-google"]')).toBeVisible()
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `profile-picture-${size}`)
      await mine(page).click()
      await expect(page.getByRole('menu').locator('img[src="/api/me/pictures/face-google"]')).toBeVisible()
      await picture(page, `menu-picture-${size}`, false)
    })
  })
}

test('the pictures of the accounts are offered, and the initials stay until one is chosen', async ({ page }) => {
  await useFakeApi(page, { signIns: WITH_PICTURES })
  await servePictures(page)
  await page.goto('/profile')
  await expect(page.getByRole('radio', { name: 'From Google' })).not.toBeChecked()
  await expect(page.getByRole('radio', { name: 'From Discord' })).not.toBeChecked()
  await expect(page.getByRole('radio', { name: 'From GitHub' })).toHaveCount(0)
  await expect(page.getByRole('radio', { checked: true }).and(page.locator('[name=vignette]'))).toHaveCount(1)
  await expect(mine(page).locator('img[src^="/api/me/pictures/"]')).toHaveCount(0)
})

test('a chosen picture is kept, and a place brings the initials back', async ({ page }) => {
  const server = await useFakeApi(page, { signIns: WITH_PICTURES })
  await servePictures(page)
  await page.goto('/profile')
  await page.getByText('From Discord').click()
  await expect(page.getByRole('radio', { name: 'From Discord' })).toBeChecked()
  await expect.poll(() => server.requests.filter(({ method }) => method === 'PUT').map(({ body }) => body)).toEqual([{ name: 'Robin', vignette: null, language: null, picture: 'discord' }])
  await page.reload()
  await expect(page.getByRole('radio', { name: 'From Discord' })).toBeChecked()
  await expect(mine(page).locator('img[src="/api/me/pictures/face-discord"]')).toBeVisible()

  await page.getByText('The dungeon').click()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
  await expect(mine(page).locator('img[src^="/api/me/pictures/"]')).toHaveCount(0)
  await expect.poll(() => server.requests.filter(({ method }) => method === 'PUT').at(-1)?.body).toEqual({ name: 'Robin', vignette: 'DUNGEON', language: null, picture: '' })
  await page.reload()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
})

test('the place somebody already has can be chosen again in place of a picture', async ({ page }) => {
  await useFakeApi(page, { signIns: WITH_PICTURES })
  await servePictures(page)
  await page.goto('/profile')
  await page.getByText('The dungeon').click()
  await page.getByText('From Google').click()
  await expect(page.getByRole('radio', { name: 'From Google' })).toBeChecked()
  await page.getByText('The dungeon').click()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
  await expect(mine(page).locator('img[src^="/api/me/pictures/"]')).toHaveCount(0)
})

test('a picture that is not saved goes back to what it was', async ({ page }) => {
  const server = await useFakeApi(page, { signIns: WITH_PICTURES })
  await servePictures(page)
  await page.goto('/profile')
  await page.getByText('The dungeon').click()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
  server.fail('PUT', /^\/me$/, 500)
  await page.getByText('From Google').click()
  await expect(page.getByText(/^Not saved/)).toBeVisible()
  await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
})

test('a way that is removed takes its picture along', async ({ page }) => {
  await useFakeApi(page, { signIns: WITH_PICTURES })
  await servePictures(page)
  await page.goto('/profile')
  await page.getByText('From Discord').click()
  await expect(pictureOf(page, 'face-discord').first()).toBeVisible()
  await page.getByRole('button', { name: 'Remove Discord' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Remove/ }).click()
  await expect(page.getByRole('radio', { name: 'From Discord' })).toHaveCount(0)
  await expect(pictureOf(page, 'face-discord')).toHaveCount(0)
})

test('the initials are there when the picture cannot be loaded', async ({ page }) => {
  await useFakeApi(page, { signIns: WITH_PICTURES })
  await page.route('**/api/me/pictures/*', (route) => route.fulfill({ status: 404 }))
  await page.goto('/profile')
  await page.getByText('From Google').click()
  await expect(page.getByRole('radio', { name: 'From Google' })).toBeChecked()
  await expect(mine(page).locator('[data-letters="RO"]')).toBeVisible()
  await expect(pictureOf(page, 'face-google')).toHaveCount(0)
})

test('no choice moves away under the pointer while the pictures are on their way', async ({ page }) => {
  const server = await useFakeApi(page, { signIns: WITH_PICTURES })
  await servePictures(page)
  server.slowDown(/sign-ins/, 600)
  const known = page.waitForResponse('**/api/me/sign-ins')
  await page.goto('/profile')
  await expect(page.getByLabel('Your name')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'The tavern' })).toHaveCount(0)
  await known
  await expect(page.getByRole('radio', { name: 'From Google' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'The tavern' })).toBeVisible()
})
