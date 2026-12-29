import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { additionOf } from '../src/test/data/books'
import { fillLibrary } from '../src/test/data/manyStories'
import { waitingChanges, waitingChangesIn, waitingPerson, waitingScene, waitingSession, waitingStory } from '../src/test/data/suggestions'
import { useFakeApi } from './fake'
import { SIZES, STORIES } from './helpers'

const FIGHTS: Record<string, string> = { shadowrun: 'The coast road', paranoia: 'Mood Pumping Station 3', 'fifth-edition': 'Nine stones', 'draw-steel': 'Nine feet wide', vampire: 'Room for a second name' }

test.use({ contextOptions: { reducedMotion: 'reduce' } })

/** The initials in a token stand for the name, which is written below it. */
const isInitials = (rule: string, target: string) => rule === 'label-content-name-mismatch' && /data-(token|item)/.test(target)

const expectAccessible = async (page: Page, screen: string) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  const serious = violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .flatMap(({ id, nodes }) => nodes
      .filter(({ target }) => !isInitials(id, target.join(' ')))
      .map(({ target, failureSummary }) => `${id}: ${target.join(' ')} ${failureSummary}`))
  expect.soft(serious, screen).toEqual([])
}

test('the way in', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
  await expectAccessible(page, 'sign in')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page.getByRole('link', { name: 'The Harmon Files' })).toBeVisible()
  await expectAccessible(page, 'library')
  await page.goto('/new')
  await expect(page.getByRole('heading', { name: 'What are you playing?' })).toBeVisible()
  await expectAccessible(page, 'choosing a game')
})

test('a library that is used, and a search that finds nothing', async ({ page }) => {
  const server = await useFakeApi(page)
  fillLibrary(server, 9)
  server.pinned.add('harmon').add('smile-quota')
  server.played.set('the-night-mill-1', '2026-02-06T19:30:00Z')
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Go on' })).toBeVisible()
  await expectAccessible(page, 'a library that is used')
  await page.getByRole('searchbox', { name: 'Find a story' }).fill('submarine')
  await expect(page.getByRole('heading', { name: 'No story like that' })).toBeVisible()
  await expectAccessible(page, 'nothing found')
})

test('what is kept, on which terms, and whose work it is', async ({ page }) => {
  const server = await useFakeApi(page, { signedIn: false })
  for (const path of ['/privacy', '/terms', '/credits']) {
    if (path === '/credits') await server.handle('POST', '/sign-in/local')
    await page.goto(path)
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
    await expectAccessible(page, path)
  }
})

test('the profile, its ways to sign in and the way out', async ({ page }) => {
  const since = '2026-05-09T18:00:00Z'
  await useFakeApi(page, { signIns: [{ provider: 'google', name: 'Robin', email: 'robin@example.org', since }, { provider: 'discord', name: 'Nova', email: null, since }] })
  await page.goto('/profile?connect=taken&with=github')
  await expect(page.getByRole('alert')).toBeVisible()
  await expectAccessible(page, 'profile')
  await page.getByRole('button', { name: 'Remove Discord' }).click()
  await expectAccessible(page, 'removing a way to sign in')
  await page.getByRole('button', { name: 'Keep it' }).click()
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await expectAccessible(page, 'deleting the account')
})

for (const story of STORIES) {
  test(`preparing ${story.game}`, async ({ page }) => {
    await useFakeApi(page)
    const base = `/sessions/${story.session}`
    for (const path of [base, `${base}/scenes/${story.scene}`, `/campaigns/${story.campaign}/people`, `/campaigns/${story.campaign}/people/${story.person}`]) {
      await page.goto(path)
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeAttached()
      await expectAccessible(page, path)
    }
  })

  test(`playing ${story.game}`, async ({ page }) => {
    const server = await useFakeApi(page)
    const base = `/sessions/${story.session}`
    const scenes = page.getByRole('navigation', { name: 'Scenes' })
    await page.goto(`${base}/play`)
    await page.getByRole('button', { name: 'Start the session' }).click()
    await expect(scenes).toBeVisible()
    await expectAccessible(page, 'opening')

    await scenes.getByRole('button').nth(1).click()
    await page.getByRole('button', { name: 'Buy me time' }).click()
    await page.getByRole('button', { name: 'Read, next' }).click()
    await page.getByRole('checkbox').or(page.getByRole('button', { name: /comes? out here/ })).first().click()
    await expectAccessible(page, 'scene')
    await page.getByRole('complementary').getByRole('button').first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAccessible(page, 'person beside the scene')
    await page.getByRole('button', { name: 'Close' }).click()

    await scenes.getByRole('button', { name: FIGHTS[story.game as keyof typeof FIGHTS] }).click()
    await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
    await page.locator('[data-token]').first().click()
    await page.getByRole('region', { name: 'Turns' }).getByRole('button', { name: /^(First turn|Go now)/ }).first().click()
    await expectAccessible(page, 'fight')

    const [battle] = [...server.battles.values()]
    await page.goto(`/table/${battle?.tableCode}`)
    await expect(page.getByText('Round 1')).toBeVisible()
    await expectAccessible(page, 'table')

    await page.goto(`${base}/afterwards`)
    await page.getByRole('button', { name: 'Move the world' }).click()
    await page.getByRole('button', { name: 'Make it true' }).first().click()
    await expect(page.getByRole('button', { name: 'Take it back' })).toBeVisible()
    await expectAccessible(page, 'afterwards')
    await page.getByRole('button', { name: 'Prepare session 2' }).click()
    await expect(page.getByRole('button', { name: /Keep it/ })).toBeVisible()
    await expectAccessible(page, 'next session')
  })
}

for (const { game, session } of STORIES) {
  test(`changing the session and playing again in ${game}`, async ({ page }) => {
    const server = await useFakeApi(page)
    const first = server.sessions.get(session)
    if (!first) throw new Error('No story')
    server.sessions.set('second', { ...structuredClone(first), id: 'second', number: 2, title: 'Low tide' })
    await page.goto('/sessions/second')
    await expect(page.getByText('You are here')).toBeVisible()
    await expectAccessible(page, 'sessions')
    await page.getByRole('button', { name: /Change session$/ }).click()
    await expect(page.getByRole('menuitem')).toHaveCount(2)
    await expectAccessible(page, 'menu of sessions')
    await page.goto('/sessions/second/play')
    await page.getByRole('button', { name: 'Start the session' }).click()
    const scenes = page.getByRole('navigation', { name: 'Scenes' })
    await scenes.getByRole('button').nth(1).click()
    await scenes.getByRole('button', { name: 'The opening' }).click()
    await expect(page.getByRole('region', { name: 'Where you stopped' })).toBeVisible()
    await expectAccessible(page, 'where they stopped')
  })
}

test('reading what waits', async ({ page }) => {
  const server = await useFakeApi(page)
  const all = [waitingStory(), waitingSession(), waitingScene(), waitingPerson()]
  for (const suggestion of all) server.suggestions.set(suggestion.id, suggestion)
  for (const path of ['/', '/sessions/berth-nine']) {
    await page.goto(path)
    await expect(page.getByRole('region', { name: 'Waiting for you' })).toBeVisible()
    await expectAccessible(page, path)
  }
  for (const { id } of all) {
    await page.goto(`/suggestions/${id}`)
    await expect(page.getByRole('button', { name: 'Keep it' })).toBeVisible()
    for (const summary of await page.locator('summary').all()) await summary.click()
    await expectAccessible(page, id)
  }
})

for (const { game, campaign, session } of STORIES) {
  test(`reading a review of ${game}`, async ({ page }) => {
    const server = await useFakeApi(page)
    const world = server.worlds.get(campaign)
    const evening = server.sessions.get(session)
    if (!world || !evening) throw new Error('No story')
    const all = [waitingChangesIn(world, evening), ...(game === 'shadowrun' ? [waitingChanges()] : [])]
    for (const review of all) {
      server.suggestions.set(review.id, review)
      await page.goto(`/suggestions/${review.id}`)
      await page.getByRole('button', { name: /^Leave out/ }).last().click()
      await expect(page.getByRole('button', { name: /^Keep \d+ of/ })).toBeVisible()
      await expectAccessible(page, review.id)
    }
  })
}

test('the shelf', async ({ page }) => {
  const server = await useFakeApi(page)
  server.library.readUpTo('draw-steel', 2)
  server.library.bookOf('book-the-lantern-road').place = 7
  await page.route('**/pieces/*', () => undefined)
  await page.goto('/books')
  await page.getByRole('link', { name: 'The Lantern Road' }).waitFor()
  await expectAccessible(page, 'shelf')
  await page.getByRole('searchbox').fill('grapling')
  await expect(page.getByRole('heading', { name: /about “grappling”/ }).first()).toBeVisible()
  await expectAccessible(page, 'search on the shelf')
  await page.getByRole('searchbox').fill('')
  await page.getByRole('button', { name: 'More about The Lantern Road' }).click()
  await expectAccessible(page, 'menu of a book')
  await page.keyboard.press('Escape')
  await page.locator('input[type=file]').setInputFiles([
    { name: 'Tides.pdf', mimeType: 'application/pdf', buffer: Buffer.from(additionOf('Tides').bytes) }, { name: 'holiday.pdf', mimeType: 'application/pdf', buffer: Buffer.from('a picture') },
  ])
  await expect(page.getByRole('button', { name: 'Put it on the shelf' })).toBeDisabled()
  await expectAccessible(page, 'adding a book')
  await page.getByRole('checkbox').check({ force: true })
  await page.getByRole('button', { name: 'Put it on the shelf' }).click()
  await expect(page.getByText('On its way', { exact: true })).toBeVisible()
  await expectAccessible(page, 'a book on its way')
})

test('a shelf without books', async ({ page }) => {
  await useFakeApi(page, { books: 'none' })
  await page.goto('/books')
  await expect(page.getByRole('heading', { name: 'Never leaf through a rulebook again' })).toBeVisible()
  await expectAccessible(page, 'empty shelf')
})

for (const { game, session, scene } of STORIES) {
  for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    test(`looking something up in ${game}, ${size.width} wide`, async ({ page }) => {
      await page.setViewportSize(size)
      await useFakeApi(page)
      await page.goto(`/sessions/${session}/scenes/${scene}`)
      await page.getByRole('button', { name: 'Look it up' }).click()
      await expect(page.getByRole('option').first()).toBeVisible()
      await expectAccessible(page, 'look-up before typing')
      await page.getByRole('combobox', { name: 'Look it up' }).fill('grapling')
      await expect(page.getByText(/This is what your books say/)).toBeVisible()
      await expectAccessible(page, 'what was found')
      await page.keyboard.press('Enter')
      await expect(page.locator('[data-page] canvas').first()).toBeVisible()
      await page.getByRole('button', { name: 'Keep this page at hand' }).click()
      await expect(page.getByRole('status').filter({ hasText: 'At hand in this story' })).toBeVisible()
      await expectAccessible(page, 'reader')
      await page.getByRole('button', { name: 'Contents' }).click()
      await expect(page.getByRole('region', { name: 'Contents' }).getByRole('listitem').first()).toBeVisible()
      await expectAccessible(page, 'contents')
      await page.getByRole('button', { name: 'Search in this book' }).click()
      await page.getByRole('searchbox').fill('grappling')
      await expect(page.getByText(/^\d places?$/)).toBeVisible()
      await expectAccessible(page, 'search in the book')
    })
  }
}

const CREATURES: Record<string, string> = { shadowrun: 'lamp eater', paranoia: 'stamp hound', 'fifth-edition': 'flour ghost', 'draw-steel': 'stone toad', vampire: 'curtain moth' }

for (const { game, campaign, session, scene } of STORIES) {
  for (const { name, width, height } of SIZES) {
    test(`what an assistant brings from the books of ${game}, on a ${name}`, async ({ page }) => {
      test.slow()
      await page.setViewportSize({ width, height })
      const server = await useFakeApi(page)
      await page.goto(`/sessions/${session}/scenes/${scene}`)
      await page.getByRole('button', { name: 'Look it up' }).click()
      const field = page.getByRole('combobox', { name: 'Look it up' })
      await field.fill('how does grappling work?')
      const ask = page.getByRole('button', { name: /^Ask your books/ })
      await ask.waitFor()
      await expectAccessible(page, 'a question')
      await ask.click()
      await expect(page.getByRole('list', { name: 'How it is done' })).toBeVisible()
      const all = page.getByRole('button', { name: 'All of the answer' })
      if (await all.isVisible()) await all.click()
      await expectAccessible(page, 'short answer')
      await field.fill('who pays nothing here?')
      await ask.click()
      await expect(page.getByText("Your books don't say")).toBeVisible()
      await expect(page.getByRole('listbox')).toHaveCSS('opacity', '1')
      await expectAccessible(page, 'nothing in the books')
      await field.fill(CREATURES[game] ?? '')
      await expect(page.getByRole('option').first()).toContainText(new RegExp(CREATURES[game] ?? '', 'i'))
      await page.getByRole('option', { name: /^Bring into the story/ }).first().click()
      await page.getByRole('button', { name: /^Keep / }).waitFor()
      await expectAccessible(page, 'somebody from a book')
      await page.getByRole('button', { name: /^Keep / }).click()
      await page.getByRole('button', { name: 'Add one' }).waitFor()
      await expectAccessible(page, 'now in the story')
      await page.goto(`/campaigns/${campaign}/people/${server.worlds.get(campaign)?.people.at(-1)?.id}`)
      await expect(page.getByText('From your book')).toBeVisible()
      await expectAccessible(page, 'where they come from')
      await page.goto(`/sessions/${session}/play`)
      await page.getByRole('button', { name: 'Start the session' }).click()
      const second = page.getByRole('navigation', { name: 'Scenes' }).getByRole('button').nth(1)
      await second.click()
      await expect(second).toHaveAttribute('aria-current', 'true')
      await page.getByLabel('What happened, or your question').last().fill('What is on the body?')
      await page.getByRole('button', { name: 'Help me' }).click()
      await page.getByRole('button', { name: /^Take / }).nth(1).click()
      await page.evaluate(() => { window.scrollTo(0, 0) })
      await expectAccessible(page, 'things to take')
    })
  }
}
