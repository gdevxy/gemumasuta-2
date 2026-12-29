import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import type { FakeServer } from '../src/test/server'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES, striped } from './helpers'

const HARMON = '/campaigns/harmon/people'
const FIGHTS: Record<string, string> = { shadowrun: 'The coast road', paranoia: 'Mood Pumping Station 3', 'fifth-edition': 'Nine stones', 'draw-steel': 'Nine feet wide', vampire: 'Room for a second name' }

const players = (page: Page) => page.getByRole('region', { name: 'Your players' })
const faces = (page: Page) => players(page).locator('img')
const party = (server: FakeServer, campaign = 'harmon') => server.worlds.get(campaign)?.campaign.party ?? []

const bring = async (page: Page, label: string) => players(page).getByLabel(label).setInputFiles(await striped(page, 800, 1000))
const more = async (page: Page, who: string, what: string) => {
  await players(page).getByRole('button', { name: `More for ${who}` }).click()
  await page.getByRole('menuitem', { name: what }).click()
}

const startFight = async (page: Page, session: string, scene: string) => {
  await page.goto(`/sessions/${session}/play`)
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: scene }).click()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  await expect(page.getByRole('region', { name: 'Turns' })).toBeVisible()
}

/** Somebody under a coloured light, so that a screenshot tells whether a face sits well in its frame. */
const sitter = (page: Page, hue: number) => page.evaluate(async (tone) => {
  const canvas = new OffscreenCanvas(600, 750)
  const brush = canvas.getContext('2d')
  if (brush) {
    const light = brush.createLinearGradient(0, 0, 600, 750)
    light.addColorStop(0, `hsl(${tone} 60% 58%)`)
    light.addColorStop(1, `hsl(${tone + 50} 45% 16%)`)
    brush.fillStyle = light
    brush.fillRect(0, 0, 600, 750)
    const draw = (color: string, x: number, y: number, w: number, h: number) => {
      brush.fillStyle = color
      brush.beginPath()
      brush.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
      brush.fill()
    }
    draw(`hsl(${tone + 180} 30% 22%)`, 300, 760, 260, 250)
    draw(`hsl(${tone + 20} 35% 14%)`, 300, 260, 165, 195)
    draw('hsl(26 45% 66%)', 300, 300, 120, 158)
    draw('#1d1718', 255, 290, 13, 9)
    draw('#1d1718', 345, 290, 13, 9)
    draw('#8d4a42', 300, 385, 34, 8)
  }
  return [...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg' })).arrayBuffer())]
}, hue).then((bytes) => new Uint8Array(bytes))

/** Gives a face to everybody but the last. */
const seat = async (page: Page, server: FakeServer, campaign: string, names?: string[]) => {
  const story = server.worlds.get(campaign)?.campaign
  if (!story) throw new Error('No story')
  if (names) {
    story.players = names
    story.party = names.map((name, index) => ({ id: `seat-${index}`, name, portraitId: null }))
  }
  await page.goto('/')
  for (const [index, player] of party(server, campaign).slice(0, -1).entries()) {
    player.portraitId = `face-${player.id}`
    server.pictures.set(player.portraitId, await sitter(page, index * 67))
  }
}

test('a picture for a player is brought, replaced and taken away', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(HARMON)
  await bring(page, 'Add a picture for Vesper')
  await expect(faces(page)).toHaveCount(1)
  const first = party(server)[0]?.portraitId

  await bring(page, 'Another picture for Vesper')
  await expect.poll(() => party(server)[0]?.portraitId).not.toBe(first)
  await expect(faces(page)).toHaveAttribute('src', new RegExp(String(party(server)[0]?.portraitId)))

  await more(page, 'Vesper', 'Take the picture away')
  await expect(faces(page)).toHaveCount(0)
  expect(party(server)[0]).toMatchObject({ name: 'Vesper', portraitId: null })
})

test('a removed player comes back with their picture, and is gone once nobody wants them back', async ({ page }) => {
  await page.clock.install()
  const server = await useFakeApi(page)
  await page.goto(HARMON)
  await bring(page, 'Add a picture for Latch')
  await expect(faces(page)).toHaveCount(1)

  await more(page, 'Latch', 'Remove Latch')
  await expect(players(page).getByRole('textbox')).toHaveCount(3)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(players(page).getByLabel('Name of player 2')).toHaveValue('Latch')
  await expect(faces(page)).toHaveCount(1)
  expect(party(server)).toHaveLength(4)

  await more(page, 'Latch', 'Remove Latch')
  await page.clock.runFor(8000)
  await expect.poll(() => party(server).map(({ name }) => name)).toEqual(['Vesper', 'Psalm', 'Old Nine'])
})

test('somebody new gets a picture before their name, and what is typed meanwhile stays', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(HARMON)
  await players(page).getByRole('button', { name: 'Add a player' }).click()
  await expect(players(page).getByLabel('Name of player 5')).toBeFocused()
  await bring(page, 'Add a picture for player 5')
  await players(page).getByLabel('Name of player 5').fill('Moth')
  await players(page).getByLabel('Name of player 1').fill('Vesper Lind')
  await expect.poll(() => party(server).map(({ name }) => name)).toEqual(['Vesper Lind', 'Latch', 'Psalm', 'Old Nine', 'Moth'])
  await expect.poll(() => party(server)[4]?.portraitId).toBeTruthy()
  await expect(faces(page)).toHaveCount(1)

  await players(page).getByLabel('Name of player 5').fill('')
  await expect.poll(() => party(server)[4]?.name).toBe('')
  await players(page).getByLabel('Name of player 5').fill('Mothwing')
  await expect.poll(() => party(server)[4]?.name).toBe('Mothwing')
  await page.reload()
  await expect(faces(page)).toHaveCount(1)
  await expect(players(page).getByLabel('Name of player 5')).toHaveValue('Mothwing')
})

test('a story has at most twenty players', async ({ page }) => {
  const server = await useFakeApi(page)
  await seat(page, server, 'harmon', Array.from({ length: 19 }, (_, index) => `Runner ${index + 1}`))
  await page.goto(HARMON)
  await players(page).getByRole('button', { name: 'Add a player' }).click()
  await expect(players(page).getByRole('textbox')).toHaveCount(20)
  await expect(players(page).getByRole('button', { name: 'Add a player' })).toHaveCount(0)
})

test('a server that knows only names keeps names, and offers no pictures', async ({ page }) => {
  const server = await useFakeApi(page, { portraitsOfPlayers: false })
  const names = () => server.worlds.get('harmon')?.campaign.players
  await page.goto(HARMON)
  await expect(players(page).locator('input[type=file]')).toHaveCount(0)
  await players(page).getByLabel('Name of player 1').fill('Vesper Lind')
  await more(page, 'Latch', 'Remove Latch')
  await expect.poll(names).toEqual(['Vesper Lind', 'Psalm', 'Old Nine'])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(names).toEqual(['Vesper Lind', 'Latch', 'Psalm', 'Old Nine'])
})

test('players are looked after with the keyboard alone', async ({ page }) => {
  await useFakeApi(page)
  await page.goto(HARMON)
  await players(page).getByLabel('Add a picture for Vesper').focus()
  await page.keyboard.press('Tab')
  await expect(players(page).getByLabel('Name of player 1')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(players(page).getByRole('button', { name: 'More for Vesper' })).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(players(page).getByRole('textbox')).toHaveCount(3)
})

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } })

    for (const count of [0, 1, 5, 20]) {
      test(`${count} players on the page of people`, async ({ page }) => {
        const server = await useFakeApi(page)
        await seat(page, server, 'harmon', Array.from({ length: count }, (_, index) => (index === 2 ? 'Bartholomew Quillfeather' : `Runner ${index + 1}`)))
        await page.goto(HARMON)
        await expect(players(page).getByRole('textbox')).toHaveCount(count)
        await players(page).scrollIntoViewIfNeeded()
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await picture(page, `players-${count}-${size}`)
      })
    }

    for (const { game, campaign, session, scene } of STORIES) {
      test(`the players of ${game}, from their page to the table`, async ({ page }) => {
        test.slow()
        const server = await useFakeApi(page)
        await seat(page, server, campaign)
        await page.goto(`/campaigns/${campaign}/people`)
        await expect(faces(page)).toHaveCount(party(server, campaign).length - 1)
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations.filter(({ impact }) => impact === 'serious' || impact === 'critical')).toEqual([])
        await picture(page, `players-${game}-${size}`)
        await players(page).getByRole('button', { name: /^More for/ }).first().click()
        await expect(page.getByRole('menuitem', { name: 'Take the picture away' })).toBeVisible()
        await picture(page, `players-${game}-menu-${size}`, false)

        await page.goto(`/sessions/${session}/scenes/${scene}`)
        const map = page.getByRole('group', { name: /^Map/ })
        await map.scrollIntoViewIfNeeded()
        await expect(map.locator('image[href*="face-"]').first()).toBeAttached()
        await picture(page, `players-${game}-editor-${size}`, false)

        await startFight(page, session, FIGHTS[game] ?? '')
        const turns = page.getByRole('region', { name: 'Turns' })
        await expect(turns.locator('.map-face.rounded-full img')).toHaveCount(party(server, campaign).length - 1)
        await turns.getByRole('button', { name: party(server, campaign)[0]?.name }).first().click()
        await expectNoSidewaysScroll(page)
        await picture(page, `players-${game}-fight-${size}`)

        const [battle] = server.battles.values()
        const first = battle?.combatants.find(({ side, personId }) => side === 'PLAYERS' && !personId)
        if (!battle || !first) throw new Error('No fight')
        const fallen = battle.combatants.find(({ personId }) => personId)
        if (fallen) Object.assign(fallen, { out: true, condition: 'OUT' })
        if (first.initiative !== null) first.initiative = 40
        await turns.getByRole('button', { name: new RegExp(`^First turn|now, ${first.name}`) }).click()
        await expect(turns.locator('[aria-current=true]')).toContainText(first.name)
        await picture(page, `players-${game}-turn-${size}`, false)
        await page.goto(`/table/${battle.tableCode}`)
        await expect(page.locator('.table-turn img')).toBeVisible()
        await expectNoSidewaysScroll(page)
        await picture(page, `players-${game}-table-${size}`, false)
      })
    }
  })
}
