import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'

const SITE = 'https://www.gemumasuta.com'
const PUBLIC = [
  { path: '/', title: 'Gemumasuta - tell your story without getting stuck' },
  { path: '/privacy', title: 'Privacy - Gemumasuta' },
  { path: '/terms', title: 'Terms - Gemumasuta' },
]

const headOf = (page: Page) => page.evaluate(() => ({
  titles: [...document.head.querySelectorAll('title')].map(({ textContent }) => textContent),
  descriptions: [...document.querySelectorAll<HTMLMetaElement>('meta[name=description]')].map(({ content }) => content),
  canonical: [...document.querySelectorAll<HTMLLinkElement>('link[rel=canonical]')].map(({ href }) => href),
  robots: [...document.querySelectorAll<HTMLMetaElement>('meta[name=robots]')].map(({ content }) => content),
}))

test.describe('before any script runs', () => {
  test.use({ javaScriptEnabled: false })

  test('each public page says what it is and where it lives', async ({ page }) => {
    const descriptions = new Set<string>()
    for (const { path, title } of PUBLIC) {
      await page.goto(path)
      const head = await headOf(page)
      expect(head).toMatchObject({ titles: [title], canonical: [`${SITE}${path}`], robots: [] })
      expect(head.descriptions).toHaveLength(1)
      descriptions.add(head.descriptions[0] ?? '')
    }
    expect(descriptions.size).toBe(PUBLIC.length)
  })

  test('the page behind everything private asks to be left out', async ({ page }) => {
    await page.goto('/app')
    expect(await headOf(page)).toMatchObject({ titles: ['Gemumasuta'], canonical: [], robots: ['noindex'] })
  })
})

test('the sitemap lists the public pages, and robots.txt leads to it', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.headers()['content-type']).toContain('xml')
  const listed = [...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address)
  expect(listed).toEqual(PUBLIC.map(({ path }) => `${SITE}${path}`))
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`)
  expect(robots).not.toContain('Disallow: /')
})

test('every icon is there, also the one that is asked for without being named', async ({ page, request }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/')
  const named = await page.locator('link[rel=icon], link[rel=apple-touch-icon]').evaluateAll((links) => links.map((link) => link.getAttribute('href')))
  expect(named).toEqual(['/icon.svg', '/icon.png', '/apple-touch-icon.png'])
  for (const address of [...named, '/favicon.ico']) {
    const icon = await request.get(address ?? '')
    expect(icon.status(), `${address}`).toBe(200)
    expect(icon.headers()['content-type'], `${address}`).toMatch(/^image\//)
  }
})

test('the icon for search results is as large as the page says, in steps of 48', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/')
  const { said, width, height } = await page.locator('link[rel=icon][type="image/png"]').evaluate(async (link: HTMLLinkElement) => {
    const image = new Image()
    image.src = link.href
    await image.decode()
    return { said: link.sizes.value, width: image.naturalWidth, height: image.naturalHeight }
  })
  expect(said).toBe(`${width}x${height}`)
  expect(width % 48).toBe(0)
})

test('whoever is signed out is welcomed at the front door, without being sent elsewhere', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Gemumasuta' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
  await expect(page).toHaveURL('/')
})

test('going on without an account leads from the front door to the stories', async ({ page }) => {
  await useFakeApi(page, { signedIn: false, signInOptions: { providers: [], local: true } })
  await page.goto('/')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Your stories' })).toBeVisible()
  await expect(page).toHaveURL('/')
})

test('the title follows from page to page', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/')
  await expect(page).toHaveTitle('Gemumasuta - tell your story without getting stuck')
  await page.getByRole('link', { name: 'Privacy', exact: true }).click()
  await expect(page).toHaveTitle('Privacy - Gemumasuta')
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
  await expect(page).toHaveTitle('Gemumasuta')
})
