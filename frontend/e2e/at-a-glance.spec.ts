import { expect, test } from '@playwright/test'
import { useFakeApi } from './fake'

const scenes = (page: Parameters<typeof useFakeApi>[0]) => page.getByRole('navigation', { name: 'Scenes' })

test('the script tells which scenes have a fight, secrets and nothing to read yet', async ({ page }) => {
  const server = await useFakeApi(page)
  const [first] = server.sessions.get('berth-nine')?.scenes ?? []
  if (first) first.readAloud = ['']
  await page.goto('/sessions/berth-nine')
  const card = (name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) })
  await expect(card('The Wet Match')).toContainText('Nothing to read yet')
  await expect(card('The Wet Match')).not.toContainText('Fight ready')
  await expect(card('The loading floor')).toContainText('Fight ready')
  await expect(card('The loading floor').getByRole('list', { name: 'At a glance' })).toContainText(/min.*secret/)
})

test('a long scene is crossed in one tap, and says what is still empty', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine/scenes/scene-floor')
  await page.getByRole('navigation', { name: 'In this scene' }).getByRole('button', { name: 'The fight' }).click()
  await expect(page.getByRole('heading', { name: 'If it comes to a fight' })).toBeInViewport()

  await page.goto('/sessions/berth-nine')
  await page.getByRole('button', { name: 'Empty scene' }).click()
  await expect(page.getByRole('navigation', { name: 'In this scene' }).getByRole('button', { name: 'Read aloud' })).toContainText('empty')
})

test('a scene without a name can be written and played', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine')
  await page.getByRole('button', { name: 'Empty scene' }).click()
  await page.getByLabel('Paragraph 1', { exact: true }).fill('Nobody has been here for years.')
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()

  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('main').getByRole('listitem').getByRole('button', { name: 'A place without a name' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'A place without a name' })).toBeVisible()
  await expect(page.getByText('Nobody has been here for years.')).toBeVisible()
})

test('whatever is added can be written at once', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine/scenes/scene-floor')
  await page.getByRole('button', { name: 'Add a note' }).click()
  await expect(page.getByLabel('What it is about').last()).toBeFocused()

  await page.goto('/sessions/berth-nine')
  await page.getByRole('button', { name: 'Add a moment' }).click()
  await page.keyboard.type('Noon')
  await expect(page.getByText('Noon')).toBeVisible()
})

test('the reading shows how far it is, and visited scenes stay readable', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await scenes(page).getByRole('button', { name: 'The Wet Match' }).click()
  await expect(page.getByText(/^1 of \d$/)).toBeVisible()
  const next = page.getByRole('button', { name: 'Read, next' })
  while (await next.isVisible()) await next.click()
  await expect(page.getByText('All read')).toBeVisible()

  await scenes(page).getByRole('button', { name: 'Row Fourteen' }).click()
  await expect(scenes(page).getByRole('button', { name: /^The Wet Match ?, visited$/ })).toBeVisible()
})

test('what happened folds away, and can be read again', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await scenes(page).getByRole('button', { name: 'The Wet Match' }).click()
  await page.getByRole('button', { name: 'Buy me time' }).click()
  await page.getByRole('button', { name: 'It happened' }).click()
  const kept = page.locator('details').filter({ hasText: 'It happened.' })
  await expect(kept).not.toHaveAttribute('open')
  await kept.locator('summary').click()
  await expect(kept).toHaveAttribute('open')
})

test('a place without a text says so', async ({ page }) => {
  const server = await useFakeApi(page)
  const [first] = server.sessions.get('berth-nine')?.scenes ?? []
  if (first) first.readAloud = []
  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await scenes(page).getByRole('button', { name: 'The Wet Match' }).click()
  await expect(page.getByText('Nothing to read here yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Write the text' }).click()
  await expect(page.getByRole('button', { name: 'Add a paragraph' })).toBeVisible()
})

for (const [language, long] of [['German', 'Donaudampfschifffahrtsgesellschaftskapitänswitwe'], ['French', 'Anticonstitutionnellement, la surintercommunicabilité']] as const) {
  test(`long ${language} words fit the narrowest phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    const server = await useFakeApi(page)
    const session = server.sessions.get('berth-nine')
    const world = server.worlds.get('harmon')
    if (!session || !world) throw new Error('The story is missing')
    session.title = long
    for (const hour of session.timeline) Object.assign(hour, { at: 'Mitternacht', what: long })
    for (const scene of session.scenes) Object.assign(scene, { name: long, place: long })
    for (const person of world.people) Object.assign(person, { name: long, wants: long })
    for (const secret of world.secrets) secret.text = long
    const fits = () => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)

    for (const path of ['/sessions/berth-nine', '/sessions/berth-nine/scenes/scene-floor', '/campaigns/harmon/people', '/campaigns/harmon/people/tolliver', '/sessions/berth-nine/afterwards']) {
      await page.goto(path)
      await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
      await fits()
    }
    await page.goto('/sessions/berth-nine/play')
    await page.getByRole('button', { name: 'Start the session' }).click()
    await scenes(page).getByRole('button').nth(1).click()
    await expect(page.getByRole('heading', { level: 1, name: long })).toBeVisible()
    await fits()
  })
}
