import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { waitingChanges, waitingChangesIn, waitingPerson, waitingScene, waitingSession, waitingStory } from '../src/test/data/suggestions'
import { useFakeApi } from './fake'
import { STORIES } from './helpers'

const FIGHTS: Record<string, string> = { shadowrun: 'The coast road', paranoia: 'Mood Pumping Station 3', 'fifth-edition': 'Nine stones', 'draw-steel': 'Nine feet wide' }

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
    await page.getByRole('button', { name: 'Start the evening' }).click()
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
