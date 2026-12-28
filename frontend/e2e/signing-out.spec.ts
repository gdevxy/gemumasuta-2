import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { picture } from './helpers'

const IDEA = 'A secret idea about a frozen man'

const ideaIn = (page: Page) => page.getByRole('textbox').first()
const begunStory = async (page: Page) => {
  await page.goto('/new')
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await ideaIn(page).fill(IDEA)
}
const openMenu = (page: Page) => page.getByRole('button', { name: /^Your menu/ }).click()
const signOut = async (page: Page) => {
  await openMenu(page)
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
}
const signInAsSomebodyElse = async (page: Page) => {
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page.getByRole('button', { name: 'Your menu, Local GM' })).toBeVisible()
}
const expectSignedOut = async (page: Page) => {
  await expect(page).toHaveURL('/sign-in')
  await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
}
const expectNothingBegun = async (page: Page) => {
  await page.goto('/new')
  await expect(page.getByRole('heading', { name: 'What are you playing?' })).toBeVisible()
}
const keptIn = (page: Page) => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))
const NOTHING = '[{},{}]'

test('a story that somebody was planning is not there for the next person', async ({ page }) => {
  await useFakeApi(page)
  await begunStory(page)
  await signOut(page)
  await expectSignedOut(page)
  await expect(page.getByRole('status').filter({ hasText: 'You are signed out' })).toBeVisible()
  await picture(page, 'signed-out', false)
  await signInAsSomebodyElse(page)
  await expect(page).toHaveURL('/')
  await expectNothingBegun(page)
})

test('signing out removes everything that was kept in the browser', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine/afterwards')
  await expect(page.getByRole('button', { name: /^Your menu/ })).toBeVisible()
  await page.evaluate(() => {
    localStorage.setItem('gemumasuta-new-story', '{"idea":"A secret idea"}')
    localStorage.setItem('looked-up-shadowrun-6e', '["grappling"]')
    localStorage.setItem('book-two-pages', 'true')
    sessionStorage.setItem('told-berth-nine', '"They ran"')
    sessionStorage.setItem('way-back', '/ai')
  })
  await signOut(page)
  await expectSignedOut(page)
  await expect.poll(() => keptIn(page)).toBe(NOTHING)
})

test('signing out that fails keeps everything, and says so', async ({ page }) => {
  const server = await useFakeApi(page)
  await begunStory(page)
  server.fail('POST', /^\/sign-out/, 500)
  await signOut(page)
  await expect(page.getByText("Signing out didn't work. Try again.")).toBeVisible()
  await expect(ideaIn(page)).toHaveValue(IDEA)
  await page.reload()
  await expect(ideaIn(page)).toHaveValue(IDEA)
})

test('whoever was signed out already is signed out all the same', async ({ page }) => {
  const server = await useFakeApi(page)
  await begunStory(page)
  await openMenu(page)
  await expect(page.getByRole('menuitem', { name: /^AI/ })).toContainText('Gemini')
  await server.handle('POST', '/sign-out')
  server.fail('POST', /^\/sign-out/, 401)
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expectSignedOut(page)
  await expect.poll(() => keptIn(page)).toBe(NOTHING)
})

test('words that are still being saved are saved before signing out', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/campaigns/harmon/people/tolliver')
  await page.getByLabel('Name', { exact: true }).fill('Tolliver the Second')
  await signOut(page)
  await expectSignedOut(page)
  expect(server.worlds.get('harmon')?.people.find(({ id }) => id === 'tolliver')?.name).toBe('Tolliver the Second')
  const written = server.requests.map(({ method, path }) => `${method} ${path}`)
  expect(written).toContain('PUT /campaigns/harmon/people/tolliver')
  expect(written.indexOf('POST /sign-out')).toBeGreaterThan(written.indexOf('PUT /campaigns/harmon/people/tolliver'))
})

test('nobody is signed out while words cannot be saved', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/campaigns/harmon/people/tolliver')
  server.fail('PUT', /people/, 422, { times: 100 })
  await page.getByLabel('Name', { exact: true }).fill('Tolliver the Second')
  await expect(page.getByRole('alert')).toContainText('is not saved yet')
  await signOut(page)
  await expect(page.getByText('Not everything is saved yet, so you are still signed in.')).toBeVisible()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Tolliver the Second')
  expect(server.requests.some(({ path }) => path === '/sign-out')).toBe(false)
})

test('something removed just before signing out stays removed', async ({ page }) => {
  const server = await useFakeApi(page)
  const secrets = () => server.worlds.get('harmon')?.secrets.length
  const before = secrets() ?? 0
  await page.goto('/sessions/berth-nine')
  await page.getByRole('button', { name: /^Remove the secret/ }).first().click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await signOut(page)
  await expectSignedOut(page)
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  expect(secrets()).toBe(before - 1)
})

test.describe('in several tabs', () => {
  test('every tab follows, and the story it was planning never comes back', async ({ context }) => {
    await useFakeApi(context)
    const [first, second] = [await context.newPage(), await context.newPage()]
    await begunStory(first)
    await second.goto('/sessions/berth-nine/afterwards')
    await second.evaluate(() => sessionStorage.setItem('told-berth-nine', '"They ran"'))
    await signOut(second)
    await expectSignedOut(second)
    await expectSignedOut(first)
    for (const tab of [first, second]) await expect.poll(() => keptIn(tab)).toBe(NOTHING)

    await signInAsSomebodyElse(first)
    await expectNothingBegun(first)
    await second.goto('/')
    await expectNothingBegun(second)
  })

  test("the players' screen stays on, and what anybody may read stays open", async ({ context }) => {
    const server = await useFakeApi(context)
    const [preparing, table, reading] = [await context.newPage(), await context.newPage(), await context.newPage()]
    await preparing.goto('/sessions/berth-nine/play')
    await preparing.getByRole('button', { name: 'Start the session' }).click()
    await preparing.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The coast road' }).click()
    await preparing.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
    await expect.poll(() => server.battles.size).toBe(1)
    const [battle] = [...server.battles.values()]
    await table.goto(`/table/${battle?.tableCode}`)
    await expect(table.getByText('Round 1')).toBeVisible()
    await reading.goto('/privacy')
    await expect(reading.getByRole('button', { name: /^Your menu/ })).toBeVisible()

    await signOut(preparing)
    await expectSignedOut(preparing)
    await expect(reading.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible()
    await expect(reading).toHaveURL('/privacy')
    await expect(table.getByText('Round 1')).toBeVisible()
    await expect(table).toHaveURL(/\/table\//)
  })

  test('a tab that slept through it forgets when it wakes up', async ({ page }) => {
    const server = await useFakeApi(page)
    await page.goto('/sessions/berth-nine/afterwards')
    await expect(page.getByRole('button', { name: /^Your menu/ })).toBeVisible()
    await page.evaluate(() => {
      sessionStorage.setItem('told-berth-nine', '"They ran"')
      localStorage.clear()
    })
    await server.handle('POST', '/sign-out')
    await page.reload()
    await expectSignedOut(page)
    expect(await keptIn(page)).toBe(NOTHING)
  })
})

test.describe('when nobody signed out', () => {
  test('whoever signs in next does not see what somebody else was planning', async ({ page }) => {
    const server = await useFakeApi(page)
    await begunStory(page)
    await page.evaluate(() => sessionStorage.setItem('told-berth-nine', '"They ran"'))
    await server.handle('POST', '/sign-out')
    await page.goto('/')
    await signInAsSomebodyElse(page)
    expect(await keptIn(page)).not.toContain('secret')
    expect(await keptIn(page)).not.toContain('They ran')
    await expectNothingBegun(page)
  })

  test('the same person finds their story again', async ({ page }) => {
    const server = await useFakeApi(page, { signedIn: false })
    await page.goto('/')
    await signInAsSomebodyElse(page)
    await begunStory(page)
    await server.handle('POST', '/sign-out')
    await page.goto('/')
    await signInAsSomebodyElse(page)
    await page.goto('/new')
    await expect(ideaIn(page)).toHaveValue(IDEA)
  })

  test('a tab that is still open makes room for whoever signed in elsewhere', async ({ context }) => {
    const server = await useFakeApi(context)
    const [old, other] = [await context.newPage(), await context.newPage()]
    await begunStory(old)
    await server.handle('POST', '/sign-out')
    await other.goto('/')
    await signInAsSomebodyElse(other)
    await expect(old.getByRole('button', { name: 'Your menu, Local GM' })).toBeVisible()
    await expect(old).toHaveURL('/')
    await expectNothingBegun(old)
  })
})
