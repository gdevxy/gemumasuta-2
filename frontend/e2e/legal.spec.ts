import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

const PAGES = [
  { path: '/privacy', link: 'Privacy', title: 'Privacy', other: 'Terms' },
  { path: '/terms', link: 'Terms', title: 'Terms', other: 'Privacy' },
]

const titled = (page: Page, title: string) => page.getByRole('heading', { level: 1, name: title, exact: true })

for (const { path, link, title, other } of PAGES) {
  for (const signedIn of [false, true]) {
    test(`${path} opens ${signedIn ? 'signed in' : 'signed out'}`, async ({ page }) => {
      await useFakeApi(page, { signedIn })
      await page.goto(path)
      await expect(titled(page, title)).toBeVisible()
      await expect(page).toHaveURL(path)
      await expect(page.getByText('Last changed on 28 December 2026')).toBeVisible()
      await expect(page.getByRole('link', { name: 'gdevxy@gmail.com' }).first()).toHaveAttribute('href', 'mailto:gdevxy@gmail.com')
      await expect(signedIn ? page.getByRole('button', { name: /^Your menu/ }) : page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible()
    })
  }

  test(`${path} is one step from signing in, and from the credits`, async ({ page }) => {
    const server = await useFakeApi(page, { signedIn: false })
    await page.goto('/sign-in')
    await page.getByRole('link', { name: link, exact: true }).click()
    await expect(titled(page, title)).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: other, exact: true }).click()
    await expect(titled(page, other)).toBeVisible()

    await server.handle('POST', '/sign-in/local')
    await page.goto('/credits')
    await page.getByRole('main').getByRole('link', { name: link, exact: true }).click()
    await expect(titled(page, title)).toBeVisible()
  })
}

test('the page says what signing out leaves behind', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/privacy')
  const kept = page.getByRole('region', { name: 'Cookies and your browser' })
  await expect(kept).toContainText('Signing out removes it, except for pictures and parts of books in the cache of the browser')
})

test('the next page is read from its beginning', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/privacy')
  const terms = page.getByRole('main').getByRole('link', { name: 'Terms', exact: true })
  await terms.scrollIntoViewIfNeeded()
  await terms.click()
  await expect(titled(page, 'Terms')).toBeInViewport()
})

for (const { name: size, ...viewport } of SIZES) {
  test(`both can be read on a ${size}, and the way in still looks right`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await useFakeApi(page, { signedIn: false })
    for (const { path, title } of [...PAGES, { path: '/sign-in', title: 'Gemumasuta' }]) {
      await page.goto(path)
      await expect(titled(page, title)).toBeVisible()
      await expect(page.locator('#landing')).toHaveCount(0)
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `${path.slice(1)}-${size}`)
    }
  })
}
