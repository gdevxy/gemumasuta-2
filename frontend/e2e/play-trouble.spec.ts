import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'

const SESSION = '/sessions/berth-nine'
const paragraphs = (page: Page) => page.getByRole('group', { name: 'Read aloud' }).getByRole('button')

const enterFirstScene = async (page: Page) => {
  await page.goto(`${SESSION}/play`)
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The Wet Match' }).click()
  await expect(paragraphs(page).first()).toBeVisible()
}

const startFight = async (page: Page) => {
  await enterFirstScene(page)
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The coast road' }).click()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
}

const token = (page: Page, name: string) => page.locator(`[data-token][aria-label^="${name},"]`)

test('a refused change is taken back, and the GM is told', async ({ page }) => {
  const server = await useFakeApi(page)
  await enterFirstScene(page)
  server.slowDown(/learned/, 400)
  server.fail('POST', /learned/, 503)
  const secret = page.getByRole('button', { name: /Ines is his daughter/ })
  await secret.click()
  await expect(secret).toHaveAttribute('aria-pressed', 'true', { timeout: 300 })
  await expect(page.getByText(/^Not saved\./)).toBeVisible()
  await expect(secret).toHaveAttribute('aria-pressed', 'false')
})

test('words can be stopped, failing keeps the question, and reading goes on meanwhile', async ({ page }) => {
  const server = await useFakeApi(page)
  await enterFirstScene(page)
  const box = page.getByLabel('What happened, or your question')
  await box.fill('They set fire to the bar')
  server.fail('POST', /assistant\/cue/, 503)
  await page.getByRole('button', { name: 'Help me' }).click()
  await expect(page.getByRole('alert')).toContainText('The assistant has no answer this time')
  await expect(box).toHaveValue('They set fire to the bar')

  server.slowDown(/assistant\/cue/, 6000)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('The assistant is writing')).toBeVisible()
  await page.getByRole('button', { name: 'Read, next' }).click()
  await expect(paragraphs(page).nth(1)).toHaveAttribute('aria-current', 'step')
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByText('The assistant is writing')).toBeHidden()
  await expect(box).toHaveValue('They set fire to the bar')

  server.slowDown(/assistant\/cue/, 0)
  await page.getByRole('button', { name: 'Help me' }).click()
  await expect(page.getByRole('article', { name: 'They set fire to the bar' })).toBeVisible()
  await expect(box).toHaveValue('')
})

test('the place in the text, and words that were not decided about, survive a reload', async ({ page }) => {
  await useFakeApi(page)
  await enterFirstScene(page)
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await page.getByLabel('What happened, or your question').fill('They dance')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('article', { name: 'They dance' }).getByRole('button', { name: 'It happened' })).toBeEnabled()
  await page.reload()
  await expect(paragraphs(page).nth(2)).toHaveAttribute('aria-current', 'step')
  await page.getByRole('article', { name: 'They dance' }).getByRole('button', { name: 'Not this' }).click()
  await expect(page.getByRole('article', { name: 'They dance' })).toHaveCount(0)
})

test('the space key does not read on while a menu is open', async ({ page }) => {
  await useFakeApi(page)
  await enterFirstScene(page)
  await page.getByRole('button', { name: /^Your menu/ }).click()
  await expect(page.getByRole('menu')).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(paragraphs(page).nth(0)).toHaveAttribute('aria-current', 'step')
})

test('text is edited where it stands', async ({ page }) => {
  const server = await useFakeApi(page)
  await enterFirstScene(page)
  await page.getByRole('button', { name: 'Edit the text' }).click()
  await page.getByLabel('Paragraph 1', { exact: true }).fill('It is one in the morning, and it snows.')
  await page.getByRole('button', { name: 'Done editing' }).click()
  await expect(paragraphs(page).first()).toContainText('it snows')
  await expect.poll(() => server.sessions.get('berth-nine')?.scenes[0]?.readAloud[0]).toContain('it snows')
})

test('without writing help the evening still works', async ({ page }) => {
  const server = await useFakeApi(page, { keys: {} })
  await enterFirstScene(page)
  await expect(page.getByRole('button', { name: 'Help me' })).toHaveCount(0)
  await page.getByLabel('What happened', { exact: true }).fill('They bought a boat')
  await page.getByRole('button', { name: 'Just note it' }).click()
  await expect.poll(() => [...server.evenings.values()][0]?.log).toContain('They bought a boat')
  await page.getByRole('button', { name: 'Somewhere else...' }).click()
  await page.getByLabel('Place', { exact: true }).fill('The boat')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'The boat' })).toBeVisible()
})

test('a place that is not written keeps its name, and a slow one never drags the GM away', async ({ page }) => {
  const server = await useFakeApi(page)
  await enterFirstScene(page)
  server.fail('POST', /assistant\/scene/, 503)
  await page.getByRole('button', { name: 'Somewhere else...' }).click()
  await page.getByLabel('Place', { exact: true }).fill('A quiet roof')
  await page.keyboard.press('Enter')
  await page.getByRole('alert').getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByLabel('Place', { exact: true })).toHaveValue('A quiet roof')

  server.slowDown(/assistant\/scene/, 1200)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Writing A quiet roof')).toBeVisible()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'Outside Berth Nine' }).click()
  await expect(page.getByText("Tolliver's flat is ready")).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Outside Berth Nine' })).toBeVisible()
})

test('a token moves with the keyboard, and goes back when the server refuses', async ({ page }) => {
  const server = await useFakeApi(page)
  await startFight(page)
  const maren = token(page, 'Maren')
  await maren.focus()
  await page.keyboard.press('Enter')
  for (let step = 0; step < 3; step++) await page.keyboard.press('ArrowRight')
  await expect(page.locator('.map-distance')).toHaveText('3 m')
  await page.keyboard.press('Enter')
  await expect(maren).toHaveAttribute('aria-label', /column 12, row 6/)

  server.fail('POST', /move/, 422, { detail: 'That is outside the map.' })
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Not saved. That is outside the map.')).toBeVisible()
  await expect(maren).toHaveAttribute('aria-label', /column 12, row 6/)
})

test('the initiative of a player changes the order', async ({ page }) => {
  await useFakeApi(page)
  await startFight(page)
  await page.getByLabel('Initiative of Old Nine').fill('19')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Turns' }).getByRole('listitem').first()).toContainText('Old Nine')
})

test('the table keeps its picture while the connection is gone, and catches up by itself', async ({ page }) => {
  const server = await useFakeApi(page)
  await startFight(page)
  await expect(token(page, 'Maren')).toBeVisible()
  const [battle] = [...server.battles.values()]
  await page.goto(`/table/${battle?.tableCode}`)
  await expect(page.getByText('Round 1')).toBeVisible()
  await expect(page.getByRole('button')).toHaveCount(0)

  await page.route('**/api/table/**', (route) => route.abort('connectionrefused'))
  await expect(page.getByText('Reconnecting')).toBeVisible()
  await expect(token(page, 'Maren')).toBeVisible()
  if (battle) battle.round = 4
  await page.unroute('**/api/table/**')
  await expect(page.getByText('Round 4')).toBeVisible({ timeout: 10_000 })
})

test('the table survives a new version being installed, and still knows when the fight is over', async ({ page }) => {
  const server = await useFakeApi(page)
  await startFight(page)
  const [battle] = [...server.battles.values()]
  await page.goto(`/table/${battle?.tableCode}`)
  await expect(page.getByText('Round 1')).toBeVisible()

  await page.route('**/api/table/**', (route) => route.fulfill({ status: 502, contentType: 'application/problem+json', body: '{"status":502}' }))
  await expect(page.getByText('Reconnecting')).toBeVisible()
  await expect(token(page, 'Maren')).toBeVisible()
  if (battle) battle.round = 4
  await page.unroute('**/api/table/**')
  await expect(page.getByText('Round 4')).toBeVisible({ timeout: 10_000 })

  await page.route('**/api/table/**', (route) => route.fulfill({ status: 404, contentType: 'application/problem+json', body: '{"status":404}' }))
  await expect(page.getByText('The fight is over.')).toBeVisible({ timeout: 10_000 })
})

test('once everybody has acted, whoever went last can open the next round', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/sessions/perfect-day/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'Mood Pumping Station 3' }).click()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  const turns = page.getByRole('region', { name: 'Turns' })
  await expect(turns).toContainText('Round 1')
  const names = [...server.battles.values()][0]?.combatants.map(({ name }) => name) ?? []

  await turns.getByRole('button', { name: `Go now, ${names[0]}` }).click()
  await turns.getByRole('button', { name: `Again for ${names[0]}` }).click()
  await expect(page.getByText('Somebody still has to go this round')).toBeVisible()
  for (const name of names.slice(1)) await turns.getByRole('button', { name: `Go now, ${name}` }).click()
  await expect(turns).toContainText('Round 1')
  await turns.getByRole('button', { name: `Again for ${names.at(-1)}` }).click()
  await expect(turns).toContainText('Round 2')
  await expect(turns.locator('[aria-current]')).toContainText(names.at(-1) ?? '')
})

test('the table waits for the first turn, and never tells that somebody hidden acts', async ({ page }) => {
  const server = await useFakeApi(page)
  await startFight(page)
  await expect(token(page, 'Maren')).toBeVisible()
  const [battle] = [...server.battles.values()]
  const act = (path: string, body: unknown = {}) => server.handle('POST', `/battles/${battle?.id}/${path}`, body)
  await page.goto(`/table/${battle?.tableCode}`)
  await expect(page.getByText('Get ready')).toBeVisible()
  const [first, second] = battle?.combatants ?? []
  await act('hide', { combatantId: second?.id, hidden: true })
  await act('turn')
  await expect(page.locator('.table-turn')).toMatchAriaSnapshot(`- status: ${first?.name}`)
  await act('turn')
  expect(battle?.turnOf).toBe(second?.id)
  await expect(page.locator(`[aria-label^="${second?.name},"]`)).toHaveCount(0)
  await expect(page.locator('.table-turn')).toMatchAriaSnapshot(`- status: ${first?.name}`)
})

test('what was improvised in a scene that is gone is still there afterwards', async ({ page }) => {
  const server = await useFakeApi(page)
  await enterFirstScene(page)
  await page.getByRole('button', { name: 'Buy me time' }).click()
  const moment = page.getByRole('article', { name: 'While you think' })
  await moment.getByRole('button', { name: 'It happened' }).click()
  await expect(moment).toContainText('It happened.')
  const scene = server.sessions.get('berth-nine')?.scenes[0]
  const read = scene?.moments[0] ?? ''
  await server.handle('DELETE', `/sessions/berth-nine/scenes/${scene?.id}`)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Berth Nine' })).toBeVisible()
  await page.getByRole('link', { name: 'Afterwards' }).click()
  await expect(page.getByRole('heading', { name: 'From scenes you removed' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'While you think' })).toContainText(read)
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: 'reduce' } })

  test('a token follows the finger and the page stays still', async ({ page }) => {
    await useFakeApi(page)
    await startFight(page)
    const maren = token(page, 'Maren')
    await maren.scrollIntoViewIfNeeded()
    const before = await maren.getAttribute('aria-label')
    const box = await maren.locator('.map-token-body').boundingBox()
    if (!box) throw new Error('The token is not on screen')
    const target = await maren.locator('rect').first().boundingBox()
    expect(Math.min(target?.width ?? 0, target?.height ?? 0)).toBeGreaterThanOrEqual(44)
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    const scrolled = await page.evaluate(() => window.scrollY)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let step = 1; step <= 6; step++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - step * 6, y: y + step * 14 }] })
    await expect(page.locator('.map-distance')).toBeVisible()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(maren).not.toHaveAttribute('aria-label', before ?? '')
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled)
  })
})
