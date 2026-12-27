import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

const startFight = async (page: Page, session: string, scene: string) => {
  await page.goto(`/sessions/${session}/play`)
  await page.getByRole('button', { name: 'Start the evening' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: scene }).click()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  await expect(page.getByRole('heading', { name: 'Round 1' })).toBeVisible()
}
const FIFTH = ['the-night-mill-1', 'Nine stones'] as const
const STEEL = ['nine-saints-1', 'Nine feet wide'] as const

const putOn = async (page: Page, name: RegExp) => {
  const somebody = page.getByRole('button', { name }).first()
  await somebody.scrollIntoViewIfNeeded()
  const box = await somebody.boundingBox()
  if (!box) throw new Error('Nobody there')
  await page.mouse.click(box.x + box.width / 2 + 3, box.y + box.height / 2 + 3)
}

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport })

    for (const [game, story, kind] of [['fifth', FIFTH, 'Sphere'], ['steel', STEEL, 'Burst'], ['shadowrun', ['berth-nine', 'The loading floor'], 'Cone'], ['paranoia', ['perfect-day', 'Mood Pumping Station 3'], 'Blast']] as const) {
      test(`an area fits the screen in ${game}`, async ({ page }) => {
        await useFakeApi(page)
        await startFight(page, story[0], story[1])
        await page.getByRole('button', { name: kind, exact: true }).click()
        await expect(page.getByRole('region', { name: 'The area' })).toBeInViewport()
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await picture(page, `area-${game}-${size}`, false)
      })
    }
  })
}

test('a sphere hurts everybody inside, and one step takes it all back', async ({ page }) => {
  const server = await useFakeApi(page)
  await startFight(page, ...FIFTH)
  await page.getByRole('button', { name: 'Sphere' }).click()
  await putOn(page, /^The drowned ox, opponent/)
  const area = page.getByRole('region', { name: 'The area' })
  const ox = area.getByRole('button', { name: /^The drowned ox/ })
  await expect(ox).toContainText('All')
  await ox.click()
  await expect(ox).toContainText('Half')
  await area.getByRole('textbox', { name: 'How much for everybody inside' }).fill('20')
  await area.getByRole('button', { name: /^Hit \d+$/ }).click()
  await expect(area).toBeHidden()
  const hurt = server.requests.findLast(({ path }) => path.endsWith('/hurt'))?.body as { blows: { amount: number }[] }
  expect(hurt.blows.map(({ amount }) => amount)).toContain(10)

  const turns = page.getByRole('region', { name: 'Turns' })
  const before = await turns.getByRole('button', { name: /^The drowned ox/ }).innerText()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByText(/^Taken back/)).toBeVisible()
  await expect(turns.getByRole('button', { name: /^The drowned ox/ })).not.toHaveText(before)
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
})

test('fog stays on the map for the players, and is moved and lifted again', async ({ page }) => {
  const server = await useFakeApi(page)
  await startFight(page, ...FIFTH)
  const shown = async () => {
    const code = [...server.battles.values()][0]?.tableCode ?? ''
    return (JSON.parse((await server.handle('GET', `/table/${code}`)).body) as { areas: { name: string; x: number }[] }).areas
  }
  await page.getByRole('button', { name: 'Sphere' }).click()
  const area = page.getByRole('region', { name: 'The area' })
  await area.getByRole('textbox', { name: 'Name of the area' }).fill('Fog')
  expect(await shown()).toEqual([])
  await area.getByRole('button', { name: 'Leave it on the map' }).click()
  await expect.poll(shown).toMatchObject([{ name: 'Fog' }])
  const [{ x = 0 } = {}] = await shown()

  await page.getByRole('button', { name: 'Fog, an area the players see' }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /^Place the area: Fog/ }).press('ArrowRight')
  await area.getByRole('button', { name: 'Keep it here' }).click()
  await expect.poll(shown).toMatchObject([{ name: 'Fog', x: x + 1 }])

  await page.getByRole('button', { name: 'Fog, an area the players see' }).focus()
  await page.keyboard.press('Enter')
  await area.getByRole('button', { name: 'Take it off' }).click()
  await expect.poll(shown).toEqual([])
})

test('placing an area moves nobody, and Escape puts it away', async ({ page }) => {
  const server = await useFakeApi(page)
  await startFight(page, ...STEEL)
  await page.getByRole('button', { name: 'Line' }).click()
  await putOn(page, /^Kettrick Vane, opponent/)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('region', { name: 'The area' })).toBeHidden()
  expect(server.requests.filter(({ path }) => path.endsWith('/move'))).toEqual([])
})

test('an ally fights alongside the heroes, and may turn against them', async ({ page }) => {
  await useFakeApi(page)
  await startFight(page, ...STEEL)
  await page.getByText('Somebody joins the fight').click()
  await page.getByRole('button', { name: 'Alongside the heroes' }).click()
  await page.getByRole('listitem').getByRole('button', { name: 'The Sleeper', exact: true }).click()
  await expect(page.getByRole('button', { name: /^The Sleeper, ally, unhurt/ })).toBeVisible()
  const sleeper = page.getByRole('region', { name: 'The Sleeper' })
  await expect(sleeper).toContainText('Fights alongside the heroes.')
  await expect(sleeper).toContainText('Kettrick Vane')

  await page.getByRole('region', { name: 'Turns' }).getByRole('button', { name: 'Go now, Reaver' }).click()
  await expect(page.getByText('Now one of the heroes or an ally')).toBeVisible()
  await page.getByRole('button', { name: /^The Sleeper, ally/ }).click()
  await sleeper.getByRole('button', { name: 'Turn against the heroes' }).click()
  await expect(page.getByRole('button', { name: /^The Sleeper, opponent/ })).toBeVisible()
})

test('a turn given by mistake is taken back', async ({ page }) => {
  await useFakeApi(page)
  await startFight(page, ...FIFTH)
  await page.getByRole('button', { name: 'First turn' }).click()
  await page.getByRole('button', { name: /^Undo: / }).click()
  await expect(page.getByRole('button', { name: 'First turn' })).toBeVisible()
})

test('the table shows the ally in the colour of the players, and the fog', async ({ page, context }) => {
  const server = await useFakeApi(page)
  await startFight(page, ...FIFTH)
  await page.getByRole('button', { name: /^The baker, opponent/ }).click()
  await page.getByRole('button', { name: 'Join the adventurers' }).click()
  await page.getByRole('button', { name: 'Sphere' }).click()
  await page.getByRole('textbox', { name: 'Name of the area' }).fill('Fog')
  await page.getByRole('button', { name: 'Leave it on the map' }).click()
  await expect(page.getByRole('button', { name: 'Fog, an area the players see' })).toBeAttached()
  await picture(page, 'fog-desk', false)

  const table = await context.newPage()
  await table.setViewportSize({ width: 1600, height: 900 })
  await table.route('**/api/**', async (route) => {
    const answer = await server.handle('GET', new URL(route.request().url()).pathname.slice('/api'.length))
    await route.fulfill({ status: answer.status, contentType: answer.contentType, body: answer.body })
  })
  await table.goto(`/table/${[...server.battles.values()][0]?.tableCode ?? ''}`)
  await expect(table.locator('.map-area-name')).toHaveText('Fog')
  await expect(table.locator('[data-side="player"]').filter({ hasText: 'BA' })).toBeVisible()
  await picture(table, 'fog-table', false)
})

test('an impatient double tap hits once, and an undone fog is no longer aimed', async ({ page }) => {
  const server = await useFakeApi(page)
  await startFight(page, ...FIFTH)
  await page.getByRole('button', { name: 'Sphere' }).click()
  await page.getByRole('textbox', { name: 'How much for everybody inside' }).fill('5')
  await page.getByRole('button', { name: /^Hit \d+$/ }).evaluate((button: HTMLElement) => { button.click(); button.click() })
  await expect(page.getByRole('region', { name: 'The area' })).toBeHidden()
  expect(server.requests.filter(({ path }) => path.endsWith('/hurt'))).toHaveLength(1)

  await page.getByRole('button', { name: 'Sphere' }).click()
  await page.getByRole('button', { name: 'Leave it on the map' }).click()
  await page.getByRole('button', { name: 'Sphere, an area the players see' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Take it off' })).toBeVisible()
  await page.getByRole('button', { name: /^Undo: / }).click()
  await expect(page.getByRole('region', { name: 'The area' })).toBeHidden()
})

test('the keyboard keeps aiming after another shape was chosen', async ({ page }) => {
  await useFakeApi(page)
  await startFight(page, ...FIFTH)
  await page.getByRole('button', { name: 'Sphere' }).click()
  await page.getByRole('button', { name: 'Cone' }).click()
  await expect(page.getByRole('button', { name: /^Place the area: Cone/ })).toBeFocused()
  await page.getByRole('textbox', { name: 'Name of the area' }).focus()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('region', { name: 'The area' })).toBeHidden()
})
