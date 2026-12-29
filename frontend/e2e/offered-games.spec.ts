import { expect, test } from '@playwright/test'
import { games } from '../src/test/data/games'
import { useFakeApi } from './fake'
import { STORIES } from './helpers'

const RETIRED = 'paranoia-perfect'
const PARANOIA = 'Paranoia, Perfect Edition'
const retiring = games.map((game) => ({ ...game, offered: game.key !== RETIRED }))
const pdf = (name: string) => ({ name: `${name}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') })

test('a game without new stories is not offered, and the stories there are go on', async ({ page }) => {
  await useFakeApi(page, { games: retiring })
  await page.goto('/new')
  await expect(page.getByRole('main').getByRole('button')).toHaveCount(games.length - 1)
  await expect(page.getByRole('button', { name: PARANOIA })).toHaveCount(0)

  await page.goto('/sessions/perfect-day')
  await expect(page.locator('html')).toHaveAttribute('data-game', RETIRED)
  await page.goto('/sessions/perfect-day/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'Mood Pumping Station 3' }).click()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  await expect(page.getByRole('region', { name: 'Turns' })).toBeVisible()
})

test('a new book is never put into a game without new stories, and the books there are stay in theirs', async ({ page }) => {
  await useFakeApi(page, { games: retiring })
  await page.goto(`/books?game=${RETIRED}`)
  await expect(page.getByRole('heading', { name: PARANOIA })).toBeVisible()
  await page.locator('input[type=file]').first().setInputFiles(pdf('Paranoia Missions'))
  const added = page.getByRole('dialog', { name: 'Add a book' }).getByLabel('Game')
  await expect(added).not.toHaveValue(RETIRED)
  await expect(added.getByRole('option', { name: PARANOIA })).toHaveCount(0)
  await page.getByRole('button', { name: 'Not now' }).click()

  await page.getByRole('button', { name: 'More about Forms and How to Fear Them' }).click()
  await page.getByRole('menuitem', { name: 'Correct its details' }).click()
  await expect(page.getByRole('dialog').getByLabel('Game')).toHaveValue(RETIRED)
})

test('an idea outlives the game it was meant for', async ({ page }) => {
  await useFakeApi(page, { games: retiring })
  await page.addInitScript((game) => localStorage.setItem('gemumasuta-new-story', JSON.stringify({ game, idea: 'The team must return a balloon' })), RETIRED)
  await page.goto('/new')
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await expect(page.getByLabel('What is it about?')).toHaveValue('The team must return a balloon')
})

test('a draft whose game is gone is put away with a word, and can be had back', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/new')
  await page.getByRole('button', { name: PARANOIA }).click()
  await page.getByLabel('What is it about?').fill('The team must return a balloon')
  await page.getByRole('button', { name: 'Write it by hand' }).click()
  await expect(page.getByLabel('What is it about?')).toHaveCount(0)
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('gemumasuta-new-story') ?? '{}') as { game: string; outline: object | null })
  await expect.poll(async () => (await stored()).outline).not.toBeNull()

  await page.route('**/api/games', (route) => route.fulfill({ json: retiring }))
  await page.reload()
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await expect(page.getByLabel('What is it about?')).toHaveValue('The team must return a balloon')
  await expect(page.getByText(`${PARANOIA} takes no new stories any more, so only your idea was kept.`)).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'What are you playing?' })).toBeVisible()
  await expect.poll(stored).toMatchObject({ game: RETIRED, outline: {} })
})

const [usual] = games
if (!usual) throw new Error('No games')
const tomorrow = { ...usual, key: 'lanterns-2e', name: 'Lanterns, Second Edition' }

test('stories whose game has no face here can be found by their game', async ({ page }) => {
  const server = await useFakeApi(page, { games: [...games, tomorrow] })
  const world = server.worlds.get('harmon')
  if (world) world.campaign.game = tomorrow.key
  await page.goto(`/?game=${tomorrow.key}`)
  await expect(page.locator('article')).toHaveCount(1)
  await expect(page.locator('article')).toContainText('The Harmon Files')
  await expect(page.getByRole('radio', { name: tomorrow.name })).toBeChecked()

  await page.goto('/?game=nobody-knows')
  await expect(page.getByRole('heading', { name: 'The Harmon Files' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'No story like that' })).toHaveCount(0)
})

test('what is written by hand starts in a place its game has', async ({ page }) => {
  const elsewhere = { ...tomorrow, battlefield: { ...tomorrow.battlefield, scenery: { ...tomorrow.battlefield.scenery, moods: ['TAVERN' as const, 'FOREST' as const] } } }
  await useFakeApi(page, { games: [...games, elsewhere] })
  await page.goto('/new')
  await page.getByRole('button', { name: tomorrow.name }).click()
  await page.getByRole('button', { name: 'Write it by hand' }).click()
  await expect.poll(() => page.evaluate(() => {
    const { outline } = JSON.parse(localStorage.getItem('gemumasuta-new-story') ?? '{}') as { outline?: { session: { scenes: { mood: string }[] } } }
    return outline?.session.scenes.map(({ mood }) => mood)
  })).toEqual(['TAVERN'])
})

test('a story whose game has no face here can be opened and played', async ({ page }) => {
  const [story] = STORIES
  if (!story) throw new Error('No story')
  const server = await useFakeApi(page, { games: [...games, tomorrow] })
  const world = server.worlds.get(story.campaign)
  if (world) world.campaign.game = tomorrow.key

  await page.goto('/')
  const card = page.locator('article').filter({ hasText: story.title })
  await expect(card.locator('[data-ribbon]')).toHaveText(tomorrow.name)
  await page.goto(`/sessions/${story.session}/play`)
  await page.getByRole('button', { name: 'Start the session' }).click()
  await expect(page.getByRole('navigation', { name: 'Scenes' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-game', usual.key)
})
