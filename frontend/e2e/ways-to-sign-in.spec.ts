import { expect, test, type Page } from '@playwright/test'
import type { ConnectedSignIn, SignInProvider } from '../src/api/contract'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

const GOOGLE: ConnectedSignIn = { provider: 'google', name: 'Robin', email: 'robin@example.org', since: '2026-03-02T18:00:00Z' }
const DISCORD: ConnectedSignIn = { provider: 'discord', name: 'Nova', email: null, since: '2026-05-09T18:00:00Z' }
const GITHUB: ConnectedSignIn = { provider: 'github', name: 'robin-of-the-hood', email: 'robin.of.the.hood.and.the.merry.players@example.org', since: '2026-06-01T18:00:00Z' }

const TAKEN = 'This Discord account already has stories of its own here. Sign in with it and delete that account first, if you want to connect it to this one.'
const EXPIRED = 'That took too long, so nothing was connected. Please try again.'
const SIGNED_OUT = 'You were signed out. Sign in again to see whether your account is still there.'
const FAILED = "Connecting didn't work, so nothing has changed. Please try again."

const ways = (page: Page) => page.getByRole('region', { name: 'Ways to sign in' })
const wayOf = (page: Page, name: string) => ways(page).getByRole('listitem').filter({ has: page.getByRole('heading', { name }) })
const connect = (page: Page, name: string) => ways(page).getByRole('button', { name: `Connect ${name}` })
const remove = (page: Page, name: string) => ways(page).getByRole('button', { name: `Remove ${name}` })
const deletion = (page: Page) => page.getByRole('region', { name: 'Delete account' })
const askToDelete = async (page: Page) => {
  await deletion(page).getByRole('button', { name: 'Delete my account' }).click()
  return page.getByRole('dialog', { name: 'Delete your account?' })
}

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport })

    const expectWellMade = async (page: Page) => {
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
    }

    test('ways to sign in, and the way out, look right', async ({ page }) => {
      await useFakeApi(page, { signIns: [GOOGLE, DISCORD] })
      await page.goto('/profile')
      await expect(wayOf(page, 'Google')).toContainText('robin@example.org')
      await expect(wayOf(page, 'Discord')).toContainText('Nova')
      await expect(wayOf(page, 'GitHub')).toContainText('Not connected')
      await expectWellMade(page)
      await picture(page, `ways-${size}`)

      await remove(page, 'Discord').click()
      await expect(page.getByRole('dialog', { name: 'Remove Discord?' })).toBeVisible()
      await expectWellMade(page)
      await picture(page, `ways-remove-${size}`, false)
      await page.getByRole('button', { name: 'Keep it' }).click()

      const dialog = await askToDelete(page)
      await expect(dialog).toBeVisible()
      await expectWellMade(page)
      await picture(page, `delete-account-${size}`, false)
    })

    test('what came of connecting is in sight at once', async ({ page }) => {
      await useFakeApi(page, { signIns: [GOOGLE, GITHUB] })
      await page.goto('/profile?connect=taken&with=discord')
      await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('alert')).toHaveText(TAKEN)
      await expectWellMade(page)
      await picture(page, `ways-taken-${size}`, false)
    })

    test('whoever was signed out meanwhile learns that nothing is certain, and keeps their drafts', async ({ page }) => {
      const server = await useFakeApi(page)
      await page.goto('/profile')
      await page.evaluate(() => localStorage.setItem('gemumasuta-new-story', '{"idea":"A secret idea"}'))
      const dialog = await askToDelete(page)
      await server.handle('POST', '/sign-out')
      await dialog.getByRole('textbox').fill('delete')
      await dialog.getByRole('button', { name: 'Delete everything' }).click()

      await expect(page).toHaveURL('/sign-in')
      await expect(page.getByRole('alert')).toHaveText(SIGNED_OUT)
      await expect(page.getByText('Your account is deleted')).toHaveCount(0)
      expect(await page.evaluate(() => localStorage.getItem('gemumasuta-new-story'))).toBe('{"idea":"A secret idea"}')
      await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
      await expectWellMade(page)
      await picture(page, `signed-out-before-deleting-${size}`, false)

      await page.getByRole('button', { name: 'Go on without an account' }).click()
      await expect(page).toHaveURL('/')
      await expect(page.getByRole('link', { name: 'The Harmon Files' })).toBeVisible()
    })
  })
}

test('connecting is noted first, and confirmed on return', async ({ page, context }) => {
  const server = await useFakeApi(page)
  await context.addCookies([{ name: 'XSRF-TOKEN', value: 'a-token', url: 'http://localhost' }])
  const order: string[] = []
  page.on('request', (request) => {
    const { pathname, search } = new URL(request.url())
    if (request.method() === 'POST' || pathname.startsWith('/oauth2')) order.push(`${request.method()} ${pathname}${search} ${request.headers()['x-xsrf-token'] ?? ''}`.trim())
  })
  await page.route('**/oauth2/authorization/**', (route) => {
    server.connectWay(DISCORD)
    return route.fulfill({ contentType: 'text/html', body: '<script>location.replace("/profile?connected=discord")</script>' })
  })
  await page.goto('/profile')
  await connect(page, 'Discord').click()
  await expect(page.getByRole('status').filter({ hasText: 'Discord is connected' })).toBeVisible()
  await expect(wayOf(page, 'Discord')).toBeInViewport()
  await expect(wayOf(page, 'Discord')).toContainText('Nova')
  await expect(page).toHaveURL('/profile')
  expect(order).toEqual(['POST /api/me/sign-ins/discord a-token', 'GET /oauth2/authorization/discord?connect'])

  await page.reload()
  await expect(wayOf(page, 'Discord')).toBeVisible()
  await expect(page.getByText('Discord is connected')).toHaveCount(0)
})

test('nobody leaves when connecting could not be noted', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('POST', /sign-ins/, 500)
  await page.goto('/profile')
  await connect(page, 'GitHub').click()
  await expect(page.getByText(/^Not connected\. Something went wrong/)).toBeVisible()
  await expect(page).toHaveURL('/profile')
  await expect(connect(page, 'GitHub')).toBeEnabled()
})

for (const { came, search, text } of [
  { came: 'belongs to another account', search: '?connect=taken&with=discord', text: TAKEN },
  { came: 'belongs to another account, of a kind nobody knows', search: '?connect=taken&with=<b>steam</b>', text: TAKEN.replace('This Discord account', 'This account') },
  { came: 'came back too late', search: '?connect=expired', text: EXPIRED },
  { came: 'failed', search: '?connect=failed', text: FAILED },
]) {
  test(`a connection that ${came} says so once`, async ({ page }) => {
    await useFakeApi(page)
    await page.goto(`/profile${search}`)
    await expect(page.getByRole('alert')).toHaveText(text)
    await expect(page).toHaveURL('/profile')
    await page.reload()
    await expect(ways(page)).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
}

for (const search of ['?connected=discord', '?connected=steam', '?connected=constructor', '?connect=%3Cb%3Eyour+account+is+broken']) {
  test(`an address that claims what is not so says nothing: ${search}`, async ({ page }) => {
    await useFakeApi(page)
    await page.goto(`/profile${search}`)
    await expect(ways(page)).toBeVisible()
    await expect(page).toHaveURL('/profile')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByText(/is connected|undefined|broken/)).toHaveCount(0)
  })
}

test('the last way to sign in cannot be removed', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/profile')
  await expect(wayOf(page, 'Google')).toBeVisible()
  await expect(ways(page).getByRole('button', { name: /^Remove/ })).toHaveCount(0)
})

test('removing asks first, and the name follows the way that is left', async ({ page }) => {
  const server = await useFakeApi(page, { signIns: [GOOGLE, DISCORD] })
  const removals = () => server.requests.filter(({ method }) => method === 'DELETE').map(({ path }) => path)
  await page.goto('/profile')
  await remove(page, 'Google').click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(removals()).toEqual([])

  await remove(page, 'Google').click()
  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByText('Google no longer leads to this account')).toBeVisible()
  await expect(connect(page, 'Google')).toBeVisible()
  await expect(ways(page).getByRole('button', { name: /^Remove/ })).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Nova' })).toBeVisible()
  await expect(page.getByLabel('Your name')).toHaveValue('Nova')
  expect(removals()).toEqual(['/me/sign-ins/google'])
})

test('a removal that is refused says why', async ({ page }) => {
  const server = await useFakeApi(page, { signIns: [GOOGLE, DISCORD] })
  server.fail('DELETE', /sign-ins/, 422, { detail: 'This is your last way to sign in.' })
  await page.goto('/profile')
  await remove(page, 'Google').click()
  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('This is your last way to sign in.')
})

test('without any way to sign in there is nothing to remove, and what is set up can be connected', async ({ page }) => {
  await useFakeApi(page, { signIns: [], signInOptions: { providers: ['github'], local: true } })
  await page.goto('/profile')
  await expect(ways(page).getByRole('listitem')).toHaveCount(1)
  await expect(connect(page, 'GitHub')).toBeVisible()
  await expect(deletion(page)).toBeVisible()
})

test('where nothing is set up, it says so', async ({ page }) => {
  await useFakeApi(page, { signIns: [], signInOptions: { providers: [], local: true } })
  await page.goto('/profile')
  await expect(ways(page)).toContainText('Nobody has set up a way to sign in on this server yet.')
  await expect(ways(page).getByRole('listitem')).toHaveCount(0)
})

test('a way this page has never heard of is left out, and still counts', async ({ page }) => {
  const steam = { ...DISCORD, provider: 'steam' as SignInProvider }
  await useFakeApi(page, { signIns: [GOOGLE, steam], signInOptions: { providers: ['google', 'steam' as SignInProvider], local: false } })
  await page.goto('/profile')
  await expect(ways(page).getByRole('listitem')).toHaveCount(1)
  await expect(remove(page, 'Google')).toBeVisible()
  await expect(page.getByText('undefined')).toHaveCount(0)
})

test('a server that knows nothing about it shows neither the ways nor the way out', async ({ page }) => {
  await useFakeApi(page, { signIns: 'unknown' })
  const asked = page.waitForResponse('**/api/me/sign-ins')
  await page.goto('/profile')
  expect((await asked).status()).toBe(404)
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('region', { name: 'Vignette' })).toBeVisible()
  await expect(ways(page)).toHaveCount(0)
  await expect(deletion(page)).toHaveCount(0)
})

test('ways that did not load can be asked for again', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('GET', /sign-ins/, 403)
  await page.goto('/profile')
  await expect(ways(page).getByRole('alert')).toContainText("Your ways to sign in didn't load")
  await ways(page).getByRole('button', { name: 'Try again' }).click()
  await expect(wayOf(page, 'Google')).toBeVisible()
})

test('deleting needs the word, says what goes, and leaves nothing in the browser', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  await page.evaluate(() => {
    localStorage.setItem('gemumasuta-new-story', '{"idea":"A secret idea"}')
    localStorage.setItem('looked-up-shadowrun-6e', '["grappling"]')
    sessionStorage.setItem('told-berth-nine', '"They ran"')
  })
  const dialog = await askToDelete(page)
  for (const gone of ['stories', 'people', 'pictures', 'books', 'AI keys', 'connected assistants']) await expect(dialog).toContainText(gone)
  const go = dialog.getByRole('button', { name: 'Delete everything' })
  await expect(go).toBeDisabled()
  await dialog.getByRole('textbox').fill('delet')
  await page.keyboard.press('Enter')
  await expect(go).toBeDisabled()
  expect(server.requests.filter(({ method }) => method === 'DELETE')).toEqual([])
  await dialog.getByRole('textbox').fill('Delete ')
  await go.click()

  await expect(page).toHaveURL('/sign-in')
  await expect(page.getByText('Your account is deleted, with everything in it')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in with Discord' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0)

  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'The Harmon Files' })).toHaveCount(0)
})

test('the account can be kept', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  const dialog = await askToDelete(page)
  await dialog.getByRole('button', { name: 'Keep my account' }).click()
  await expect(dialog).toHaveCount(0)
  expect(server.requests.filter(({ method }) => method === 'DELETE')).toEqual([])
})

test('an impatient double press deletes once', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  server.slowDown(/^\/me$/, 300)
  const dialog = await askToDelete(page)
  await dialog.getByRole('textbox').fill('delete')
  await dialog.getByRole('button', { name: 'Delete everything' }).dblclick()
  await expect(page).toHaveURL('/sign-in')
  expect(server.requests.filter(({ method }) => method === 'DELETE')).toHaveLength(1)
})

test('after a deletion that was never answered, the second try leads to where it shows whether the account is gone', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  const dialog = await askToDelete(page)
  await page.route('**/api/me', async (route) => {
    await server.handle('DELETE', '/me')
    await route.abort()
  }, { times: 1 })
  await dialog.getByRole('textbox').fill('delete')
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('alert')).toContainText("We can't reach the server")
  await dialog.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page).toHaveURL('/sign-in')
  await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveText(SIGNED_OUT)

  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'The Harmon Files' })).toHaveCount(0)
})
