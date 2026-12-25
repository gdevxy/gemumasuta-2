import { expect, test, type Page } from '@playwright/test'
import { piece } from '../src/test/data/piece'
import { useFakeApi } from './fake'

const FLOOR = '/sessions/berth-nine/scenes/scene-floor'

const floorOf = (server: Awaited<ReturnType<typeof useFakeApi>>) => {
  const fight = server.sessions.get('berth-nine')?.scenes[2]?.fight
  if (!fight) throw new Error('No fight')
  return fight
}

async function startFight(page: Page) {
  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the evening' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The loading floor' }).click()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  await expect(page.getByRole('region', { name: 'Turns' })).toBeVisible()
}

test('a room is built with walls, furnished and kept in the dark', async ({ page }) => {
  const server = await useFakeApi(page)
  floorOf(server).map.pieces = []
  await page.goto(FLOOR)
  const map = () => floorOf(server).map

  await page.getByRole('button', { name: 'Room with walls' }).click()
  await page.getByRole('button', { name: 'Put one in the middle' }).click()
  await expect.poll(() => map().pieces.map(({ kind }) => kind)).toEqual(['WALL', 'WALL', 'WALL', 'WALL'])
  await page.getByLabel('Name of the room').fill('The vault')
  await page.getByLabel('Floor of the room').selectOption('Metal')
  await page.getByText('Dark until a player walks in').click()
  await expect.poll(() => map().rooms).toMatchObject([{ name: 'The vault', ground: 'METAL', unexplored: true, w: 3, h: 3 }])

  await page.getByRole('button', { name: 'Vehicles' }).click()
  await page.getByRole('button', { name: 'Aircraft', exact: true }).click()
  await page.getByRole('button', { name: 'Put one in the middle' }).click()
  await page.getByLabel('When the fight begins').selectOption('Arrives later')
  await page.getByLabel('Note about it').fill('After the first round')
  await expect.poll(() => map().pieces.at(-1)).toMatchObject({ thing: 'AIRCRAFT', w: 10, h: 7, state: 'ABSENT', note: 'After the first round' })
})

test('things happen to the place, and the table only learns what players see', async ({ page, context }) => {
  const server = await useFakeApi(page)
  const { map, foes } = floorOf(server)
  map.pieces = [
    piece('DOOR', 9, 2, 1, 1, { state: 'LOCKED', note: 'The code is 4411' }), piece('COVER', 12, 9, 1, 1, { thing: 'BARREL' }),
    piece('COVER', 6, 6, 1, 1, { thing: 'BED', note: 'He sleeps here' }), piece('VEHICLE', 1, 1, 4, 2, { thing: 'VAN', state: 'ABSENT' }),
  ]
  map.rooms = [{ name: 'Ward', x: 5, y: 3, w: 5, h: 6, ground: 'TILE', unexplored: true, raised: false }]
  await startFight(page)
  const code = [...server.battles.values()][0]?.tableCode ?? ''
  const shown = async () => (await server.handle('GET', `/table/${code}`)).body

  expect(await shown()).not.toMatch(/4411|LOCKED|sleeps|BED|VAN|Ward|Crossword/)
  await page.getByRole('button', { name: /^Door, locked/ }).click()
  await expect(page.getByText('The code is 4411')).toBeVisible()
  await page.getByRole('button', { name: 'Open it' }).click()
  await expect(page.getByRole('heading', { name: 'Door, open' })).toBeVisible()

  await page.getByRole('button', { name: /^Ward, not seen/ }).click({ position: { x: 6, y: 6 } })
  await page.getByRole('button', { name: 'Show it to them' }).click()
  await expect(page.getByText('The players can see it.')).toBeVisible()
  await page.getByRole('button', { name: /^Barrel/ }).click()
  await page.getByRole('button', { name: 'Blow it up' }).click()
  await page.getByRole('button', { name: /^Van, not here yet/ }).click()
  await page.getByRole('button', { name: 'It arrives' }).click()
  await expect(page.getByRole('heading', { name: 'Van', exact: true })).toBeVisible()

  const table = await shown()
  expect(table).toMatch(/OPEN/)
  expect(table).toMatch(/BED/)
  expect(table).toMatch(/VAN/)
  expect(table).toContain(foes[0]?.name)
  expect(table).not.toMatch(/4411|sleeps|Ward/)

  const screen = await context.newPage()
  await screen.route('**/api/**', async (route) => {
    const answer = await server.handle('GET', new URL(route.request().url()).pathname.slice('/api'.length))
    await route.fulfill({ status: answer.status, contentType: answer.contentType, body: answer.body })
  })
  await screen.goto(`/table/${code}`)
  await expect(screen.getByRole('group', { name: 'The battleground' })).toBeVisible()
})

test('the game master sees who stands behind what', async ({ page }) => {
  const server = await useFakeApi(page)
  const fight = floorOf(server)
  fight.map.pieces = [piece('COVER', 10, 4, 1, 1, { thing: 'DESK' })]
  fight.foes = fight.foes.slice(0, 1).map((foe) => ({ ...foe, x: 5, y: 4 }))
  await startFight(page)
  await page.getByRole('button', { name: /^Crossword, opponent/ }).click()
  await expect(page.getByRole('region', { name: 'Crossword', exact: true })).toContainText('behind cover: desk')
  await expect(page.locator('.map-sights path')).toHaveCount(4)
})

test('a map picture is brought in and taken away again', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  await page.getByLabel('Use your own map picture').setInputFiles({ name: 'map.png', mimeType: 'image/png', buffer: png })
  await expect.poll(() => floorOf(server).map.pictureId).toMatch(/picture/)
  await expect(page.getByRole('button', { name: 'Width: more' })).toBeDisabled()
  await page.getByRole('button', { name: 'Remove your picture' }).click()
  await expect.poll(() => floorOf(server).map.pictureId).toBeNull()

  await page.getByLabel('Use your own map picture').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a picture') })
  await expect(page.getByText("This picture can't be opened.")).toBeVisible()
})
