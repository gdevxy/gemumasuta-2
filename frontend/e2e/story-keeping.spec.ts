import { expect, test } from '@playwright/test'
import { useFakeApi } from './fake'

const FLOOR = '/sessions/berth-nine/scenes/scene-floor'

test('a story is opened from the library, and removed only after asking', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'The Harmon Files' }).click()
  await expect(page).toHaveURL(/\/sessions\/berth-nine$/)
  await page.getByRole('link', { name: 'Stories' }).click()

  await page.getByRole('button', { name: 'Remove The Harmon Files' }).click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  expect(server.worlds.has('harmon')).toBe(true)
  await page.getByRole('button', { name: 'Remove The Harmon Files' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByText('The Harmon Files is gone')).toBeVisible()
  await expect(page.getByRole('link', { name: 'The Harmon Files' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'The Smile Quota' })).toBeVisible()
  expect([...server.worlds.keys()]).toEqual(['smile-quota', 'the-night-mill', 'nine-saints', 'visitors-book'])
})

test('a story that could not be removed stays, and says why', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('DELETE', /campaigns/, 500)
  await page.goto('/')
  await page.getByRole('button', { name: 'Remove The Harmon Files' }).click()
  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByRole('link', { name: 'The Harmon Files' })).toBeVisible()
})

test('a person is added by hand', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/campaigns/harmon/people')
  await page.getByRole('button', { name: 'By hand' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Oda Brandt')
  await page.getByLabel('What they fear').fill('The tide')
  await expect.poll(() => server.worlds.get('harmon')?.people.at(-1)).toMatchObject({ name: 'Oda Brandt', fears: 'The tide' })
  await page.getByRole('link', { name: 'People', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Oda Brandt' })).toBeVisible()
})

test('players are added, renamed and removed, and stand in the next fight', async ({ page }) => {
  const server = await useFakeApi(page)
  const players = () => server.worlds.get('harmon')?.campaign.players
  await page.goto('/campaigns/harmon/people')
  await page.getByLabel('Name of player 1').fill('Vesper Lind')
  await page.getByRole('button', { name: 'Add a player' }).click()
  await page.getByLabel('Name of player 5').fill('Moth')
  await page.getByRole('button', { name: 'More for Latch' }).click()
  await page.getByRole('menuitem', { name: 'Remove Latch' }).click()
  await expect(page.getByLabel('Name of player 5')).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByLabel('Name of player 5')).toHaveValue('Moth')
  await expect.poll(players).toEqual(['Vesper Lind', 'Latch', 'Psalm', 'Old Nine', 'Moth'])

  await page.getByRole('link', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The coast road' }).click()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  await expect(page.getByRole('region', { name: 'Turns' })).toContainText('Moth')
})

test('foes and players are placed, and the ground changes', async ({ page }) => {
  const server = await useFakeApi(page)
  const fight = () => server.sessions.get('berth-nine')?.scenes[2]?.fight
  await page.goto(FLOOR)
  await expect(page.getByRole('group', { name: /^Map/ })).toBeVisible()
  const before = structuredClone(fight())
  if (!before) throw new Error('No fight')

  await page.getByLabel('Place someone').selectOption({ label: 'Maren Dace' })
  await expect(page.getByRole('button', { name: /^Maren Dace, column/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Move right' }).click()
  await page.getByRole('button', { name: 'Place for a player' }).click()
  await page.getByRole('button', { name: 'Width: more' }).click()
  await page.getByRole('button', { name: 'Height: less' }).click()
  await page.getByText('Wood', { exact: true }).click()

  await expect.poll(() => fight()?.map.ground).toBe('WOOD')
  const after = fight()
  expect(after?.map).toMatchObject({ width: before.map.width + 1, height: before.map.height - 1 })
  expect(after?.playerSpots).toHaveLength(before.playerSpots.length + 1)
  expect(after?.foes.at(-1)).toMatchObject({ name: 'Maren Dace', personId: 'dace' })

  await page.getByRole('button', { name: 'Take Maren Dace off the map' }).click()
  await expect.poll(() => fight()?.foes).toHaveLength(before.foes.length)
  await page.reload()
  await expect(page.getByLabel('Wood')).toBeChecked()
  await expect(page.getByRole('group', { name: `Map, ${before.map.width + 1} by ${before.map.height - 1} squares` })).toBeVisible()
})

test('a portrait is painted and taken away again', async ({ page }) => {
  const server = await useFakeApi(page)
  const portrait = () => server.worlds.get('harmon')?.people[0]?.portraitId
  await page.goto('/campaigns/harmon/people/ines')
  await page.getByRole('button', { name: 'Paint a portrait' }).click()
  await expect(page.locator('main img[src^="/api/pictures/"]').first()).toBeVisible()
  expect(portrait()).not.toBeNull()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Paint a portrait' })).toBeVisible()
  await expect(page.locator('main img[src^="/api/pictures/"]')).toHaveCount(0)
  expect(portrait()).toBeNull()
})
