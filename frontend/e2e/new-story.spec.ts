import { expect, test } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

const GAMES = [
  { key: 'shadowrun', name: 'Shadowrun, Sixth World', title: 'The Harmon Files' },
  { key: 'paranoia', name: 'Paranoia, Perfect Edition', title: 'The Smile Quota' },
]

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport })

    for (const game of GAMES) {
      test(`an idea becomes a kept story in ${game.key}`, async ({ page }) => {
        const server = await useFakeApi(page, { stories: false })
        await page.goto('/')
        await picture(page, `library-empty-${size}`)
        await page.getByRole('link', { name: 'New story' }).click()
        await expect(page.getByRole('heading', { name: 'What are you playing?' })).toBeVisible()
        await expectNoSidewaysScroll(page)
        await picture(page, `new-1-game-${size}`)

        await page.getByRole('button', { name: game.name }).click()
        await page.getByLabel('What is it about?').fill('Something is wrong with the tuna')
        await picture(page, `new-2-idea-${game.key}-${size}`)
        await page.getByRole('button', { name: 'Ask me five questions' }).click()

        for (let question = 1; question <= 4; question++) {
          await expect(page.getByRole('button', { name: `Question ${question} of 5` })).toHaveAttribute('aria-current', 'step')
          if (question === 3) {
            await expectNoSidewaysScroll(page)
            await expectComfortableTargets(page)
            await picture(page, `new-3-question-${game.key}-${size}`)
            await page.getByLabel('Your own answer').fill('My own idea')
            await page.getByRole('button', { name: 'That', exact: true }).click()
          } else {
            await page.locator('main button[aria-pressed]').first().click()
          }
        }
        server.slowDown(/outline/, 1200)
        await page.locator('main button[aria-pressed]').first().click()
        await expect(page.getByRole('status').filter({ hasText: 'Sketching' })).toBeVisible()
        await picture(page, `new-4-sketching-${game.key}-${size}`)

        const title = page.getByLabel('Title of the story')
        await expect(title).toHaveValue(game.title)
        await page.getByRole('link', { name: 'Stories', exact: true }).click({ trial: true })
        await expectNoSidewaysScroll(page)
        await picture(page, `new-5-review-${game.key}-${size}`)
        await title.fill('My own title')
        await page.getByRole('button', { name: 'Keep this story' }).click()
        await expect(page).toHaveURL(/\/sessions\/session-new/)
        await expect(page.getByRole('link', { name: 'My own title' })).toBeVisible()
        expect([...server.worlds.values()].map(({ campaign }) => campaign.title)).toEqual(['My own title'])
        expect(await page.evaluate(() => localStorage.getItem('gemumasuta-new-story'))).toBeNull()
      })
    }
  })
}

test('a failure half way keeps everything, survives a reload and never stores the story twice', async ({ page }) => {
  const server = await useFakeApi(page, { stories: false })
  await page.goto('/new')
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await page.getByRole('button', { name: 'Write it by hand' }).click()
  await page.getByLabel('Title of the story').fill('The quiet lift')
  await page.getByRole('button', { name: 'Add a person' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Mara')
  await page.getByLabel('Name of the scene').fill('The lobby')

  server.fail('POST', /\/sessions$/, 500)
  await page.getByRole('button', { name: 'Keep this story' }).click()
  await expect(page.getByText('the first session is not yet')).toBeVisible()

  await page.reload()
  await expect(page.getByLabel('Name of the scene')).toHaveValue('The lobby')
  await page.getByRole('button', { name: 'Keep this story' }).click()
  await expect(page.getByRole('link', { name: 'The lobby' })).toBeVisible()
  expect(server.worlds.size).toBe(1)
  expect(server.sessions.size).toBe(1)
})

test('writing can be stopped without losing the answers', async ({ page }) => {
  const server = await useFakeApi(page)
  server.slowDown(/outline/, 20_000)
  await page.goto('/new')
  await page.getByRole('button', { name: 'Paranoia, Perfect Edition' }).click()
  await page.getByLabel('What is it about?').fill('A balloon')
  await page.getByRole('button', { name: 'Ask me five questions' }).click()
  for (let question = 1; question <= 5; question++) {
    await expect(page.getByRole('button', { name: `Question ${question} of 5` })).toHaveAttribute('aria-current', 'step')
    await page.locator('main button[aria-pressed]').first().click()
  }
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('heading', { name: 'Ready to sketch it' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Change the answer/ })).toHaveCount(5)
})

test('without writing help a story starts by hand', async ({ page }) => {
  await useFakeApi(page, { keys: {}, stories: false })
  await page.goto('/new')
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await expect(page.getByText('Add an AI key to have things written for you. Everything can be written by hand.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ask me five questions' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Write it by hand' }).click()
  await page.getByRole('button', { name: 'Keep this story' }).click()
  await expect(page.getByRole('heading', { name: 'Session one' })).toBeAttached()
})
