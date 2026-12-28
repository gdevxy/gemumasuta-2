import { expect, type Page, test } from '@playwright/test'
import { useFakeApi } from './fake'

const FLOOR = '/sessions/berth-nine/scenes/scene-floor'

const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()

test('a scene saves itself, one request at a time', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  const first = page.getByLabel('Paragraph 1', { exact: true })
  await first.click()
  await page.keyboard.press('ControlOrMeta+ArrowDown')
  await page.keyboard.type(' It hums.', { delay: 20 })
  await saved(page)
  const scene = () => server.sessions.get('berth-nine')?.scenes.find(({ id }) => id === 'scene-floor')
  expect(scene()?.readAloud[0]).toMatch(/It hums\.$/)
  expect(server.requests.filter(({ method }) => method === 'PUT')).toHaveLength(1)
})

test('leaving right after typing loses nothing', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  await page.getByLabel('Name of the scene').fill('The cold floor')
  await page.getByRole('link', { name: 'Script', exact: true }).click()
  await expect(page.getByRole('link', { name: 'The cold floor' }).first()).toBeVisible()
  expect(server.sessions.get('berth-nine')?.scenes[2]?.name).toBe('The cold floor')
})

test('a change made elsewhere never overwrites what was typed', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  await expect(page.getByLabel('Name of the scene')).toBeVisible()
  const stored = server.sessions.get('berth-nine')?.scenes[2]
  if (!stored) throw new Error('No scene')
  Object.assign(stored, { name: 'Their name', version: stored.version + 1 })

  await page.getByLabel('Name of the scene').fill('My name')
  await expect(page.getByText('The loading floor was changed somewhere else')).toBeVisible()
  await expect(page.getByLabel('Name of the scene')).toHaveValue('My name')
  await page.getByRole('button', { name: 'Take the newest' }).click()
  await expect(page.getByLabel('Name of the scene')).toHaveValue('Their name')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByLabel('Name of the scene')).toHaveValue('My name')
  await expect.poll(() => stored.name).toBe('My name')
})

test('a server that is down is mentioned and tried again', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('PUT', /scenes/, 503, { times: 1 })
  await page.goto(FLOOR)
  await page.getByLabel('Where it is').fill('Somewhere cold')
  await expect(page.getByRole('alert')).toContainText('is not saved yet')
  await page.getByRole('button', { name: 'Try again' }).click()
  await saved(page)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('Enter and Backspace shape the paragraphs', async ({ page }) => {
  await useFakeApi(page)
  await page.goto(FLOOR)
  const paragraphs = page.getByLabel(/^Paragraph \d$/)
  await expect(paragraphs).toHaveCount(4)
  await paragraphs.nth(0).click()
  await page.keyboard.press('ControlOrMeta+ArrowDown')
  await page.keyboard.press('Enter')
  await page.keyboard.type('A new one.')
  await expect(paragraphs).toHaveCount(5)
  await expect(paragraphs.nth(1)).toHaveValue('A new one.')
  await page.keyboard.press('ControlOrMeta+ArrowUp')
  await page.keyboard.press('Backspace')
  await expect(paragraphs).toHaveCount(4)
})

test('a removed scene can be brought back, and is gone once the message is', async ({ page }) => {
  const server = await useFakeApi(page)
  const scenes = () => server.sessions.get('berth-nine')?.scenes.length
  await page.goto(FLOOR)
  await page.getByRole('button', { name: 'Remove this scene' }).click()
  await expect(page.getByRole('link', { name: 'The loading floor' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('link', { name: 'The loading floor' }).first().click()
  expect(scenes()).toBe(6)
  await page.getByRole('button', { name: 'Remove this scene' }).click()
  await expect.poll(scenes, { timeout: 10_000 }).toBe(5)
})

test('scenes change places with the keyboard and with a drag', async ({ page }) => {
  const server = await useFakeApi(page)
  const order = () => server.sessions.get('berth-nine')?.scenes.map(({ name }) => name).slice(0, 3)
  await page.goto('/sessions/berth-nine')
  await page.getByRole('button', { name: /^Move The Wet Match/ }).press('ArrowRight')
  await expect.poll(order).toEqual(['Outside Berth Nine', 'The Wet Match', 'The loading floor'])

  await page.getByRole('button', { name: /^Move The loading floor/ }).hover()
  await page.mouse.down()
  await page.getByRole('link', { name: 'Outside Berth Nine' }).first().hover({ force: true })
  await page.mouse.up()
  await expect.poll(order).toEqual(['The loading floor', 'Outside Berth Nine', 'The Wet Match'])
})

test('a secret with one chance is pointed out until another scene has it', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine')
  await expect(page.getByText('Only one chance')).toHaveCount(1)
  await page.getByRole('link', { name: 'Outside Berth Nine' }).first().click()
  await page.getByRole('checkbox', { name: /^Switchback sold the route/ }).press('Space')
  await page.getByRole('link', { name: 'Back to the script' }).click()
  await expect(page.getByRole('heading', { name: 'Where each secret can come out' })).toBeVisible()
  await expect(page.getByText('Only one chance')).toHaveCount(0)
})

test('holes in the story are found and get an answer', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/sessions/perfect-day')
  await page.getByRole('button', { name: 'Look for holes' }).click()
  await expect(page.getByRole('heading', { name: 'What if nobody takes the balloon?' })).toBeVisible()
  await page.getByRole('button', { name: 'Make it true' }).first().click()
  await expect(page.getByText('Also true in this world (2)')).toBeVisible()
  expect(server.worlds.get('smile-quota')?.facts).toHaveLength(2)
})

test('a scene and a person are written from one sentence and kept', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/perfect-day')
  await page.getByRole('button', { name: 'Write me a scene' }).click()
  await page.getByLabel('Where does it happen, and what is going on?').fill('Lost property')
  await page.getByRole('button', { name: 'Write it' }).click()
  await page.getByRole('button', { name: 'Keep this scene' }).click()
  await expect(page.getByLabel('Name of the scene')).toHaveValue('Lost Property')

  await page.getByRole('link', { name: 'People', exact: true }).click()
  await page.getByRole('button', { name: 'Write me someone' }).click()
  await page.getByLabel('Who are they?').fill('Counts balloons')
  await page.getByRole('button', { name: 'Write them' }).click()
  await page.getByRole('button', { name: 'Keep Lou-R-NEW-1' }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Lou-R-NEW-1')
})

test('a portrait is painted, and typing meanwhile is kept', async ({ page }) => {
  const server = await useFakeApi(page)
  server.slowDown(/portrait/, 1500)
  await page.goto('/campaigns/harmon/people/ines')
  await page.getByRole('button', { name: 'Paint a portrait' }).click()
  await expect(page.getByText('Painting')).toBeVisible()
  await page.getByLabel('What they fear').fill('Being thanked')
  await expect(page.getByRole('button', { name: 'Paint again' })).toBeVisible()
  await expect.poll(() => server.worlds.get('harmon')?.people[0]).toMatchObject({ fears: 'Being thanked', portraitId: expect.any(String) })
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('the sheet follows the game and feeds the numbers for a fight', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/campaigns/harmon/people/tolliver')
  await expect(page.getByText('6 + 1D6')).toBeVisible()
  await page.getByLabel('Reaction').fill('5')
  await expect(page.getByText('8 + 1D6')).toBeVisible()
  await page.goto('/campaigns/smile-quota/people/gus')
  await expect(page.getByLabel('Chutzpah')).toHaveValue('1')
})

for (const { name, width, height } of [{ name: 'mouse', width: 1440, height: 900 }, { name: 'small screen', width: 390, height: 844 }]) {
  test(`the map is drawn, moved and cleared on a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const server = await useFakeApi(page)
    const map = () => server.sessions.get('berth-nine')?.scenes[2]?.fight?.map
    const foe = () => server.sessions.get('berth-nine')?.scenes[2]?.fight?.foes[1]
    await page.goto(FLOOR)
    const board = page.getByRole('group', { name: /^Map/ })
    const drag = async (from: [number, number], to: [number, number]) => {
      await board.evaluate((map) => map.scrollIntoView({ block: 'center', behavior: 'instant' }))
      const box = await board.boundingBox()
      if (!box) throw new Error('No map')
      const cell = box.width / 20
      const at = ([x, y]: [number, number]) => [box.x + (x + 0.5) * cell, box.y + (y + 0.5) * cell] as const
      await page.mouse.move(...at(from))
      await page.mouse.down()
      await page.mouse.move(...at(to), { steps: 6 })
      await page.mouse.up()
    }
    const before = map()?.pieces.length ?? 0

    await page.getByRole('button', { name: 'Outside' }).click()
    await page.getByRole('button', { name: 'Water', exact: true }).click()
    await drag([12, 9], [15, 10])
    await expect.poll(() => map()?.pieces.at(-1)).toMatchObject({ kind: 'WATER', x: 12, y: 9, w: 4, h: 2 })

    await page.getByRole('button', { name: 'Move', exact: true }).click()
    await drag([8, 4], [10, 5])
    await expect.poll(foe).toMatchObject({ name: 'Sarge', x: 10, y: 5 })

    await page.getByRole('button', { name: /^Water, 4 by 2/ }).focus()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Shift+ArrowUp')
    await expect.poll(() => map()?.pieces.at(-1)).toMatchObject({ kind: 'WATER', x: 11, y: 9, w: 4, h: 1 })
    await page.keyboard.press('Delete')
    await expect.poll(() => map()?.pieces.length).toBe(before)
  })
}

test('notes for the game master are kept apart from what players notice', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(FLOOR)
  await page.getByRole('button', { name: 'Add a note' }).click()
  await page.getByLabel('What it is about').last().fill('The alarm')
  await page.getByLabel('What to remember').last().fill('Two guards come after three rounds.')
  await saved(page)
  const scene = () => server.sessions.get('berth-nine')?.scenes.find(({ id }) => id === 'scene-floor')
  await expect.poll(() => scene()?.notes.at(-1)).toEqual({ what: 'The alarm', text: 'Two guards come after three rounds.' })
  expect(scene()?.lookCloser.map(({ what }) => what)).not.toContain('The alarm')
})

test('a skill is written down and shown beside the person in play', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/campaigns/harmon/people/tolliver')
  await page.getByRole('button', { name: 'Add a skill' }).click()
  await page.getByLabel('Good at').last().fill('Close combat')
  await page.getByLabel('How good').last().fill('12, 14 with a baton')
  await saved(page)

  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'Outside Berth Nine' }).click()
  await page.getByRole('button', { name: /^Tolliver/ }).first().click()
  const drawer = page.getByRole('dialog')
  await expect(drawer.getByText('Engineering')).toBeVisible()
  await expect(drawer.getByText('12, 14 with a baton')).toBeVisible()
})

test('playing shows who says what, and what is only for the game master to do', async ({ page }) => {
  const server = await useFakeApi(page)
  const scene = server.sessions.get('berth-nine')?.scenes.find(({ id }) => id === 'scene-docks')
  if (!scene) throw new Error('No scene')
  scene.readAloud = ['The yard is dark.', 'Tolliver (quietly): "You are late."', '(He folds his arms.)', '"Come in."']
  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'Outside Berth Nine' }).click()
  const reading = page.getByRole('group', { name: 'Read aloud' })
  await expect(reading.getByRole('button', { name: /^Tolliver Okafor \(quietly\)\s*"You are late\."/ })).toBeVisible()
  await expect(reading.getByRole('button', { name: /^Tolliver Okafor\s*"Come in\."/ })).toBeVisible()
  const colourOf = (text: string) => reading.getByText(text).evaluate((words) => getComputedStyle(words).color)
  expect(await colourOf('"Come in."')).toBe(await colourOf('"You are late."'))
  expect(await colourOf('"Come in."')).not.toBe(await colourOf('The yard is dark.'))
})

test('who is talking shows while writing, and an unnamed line gets its name in one tap', async ({ page }) => {
  const server = await useFakeApi(page)
  const scene = server.sessions.get('berth-nine')?.scenes.find(({ id }) => id === 'scene-docks')
  if (!scene) throw new Error('No scene')
  scene.readAloud = ['Tolliver: "You are late."', '(He folds his arms.)', '"Come in."', 'It rains.', '« Qui est là ? »']
  await page.goto('/sessions/berth-nine/scenes/scene-docks')
  await expect(page.getByText('Tolliver Okafor goes on')).toBeVisible()
  await page.getByRole('group', { name: 'Who says this?' }).getByRole('button', { name: 'Tolliver Okafor' }).click()
  await expect(page.getByLabel('Paragraph 5', { exact: true })).toHaveValue('Tolliver Okafor : « Qui est là ? »')
  await expect(page.getByRole('group', { name: 'Who says this?' })).toHaveCount(0)
  await saved(page)

  await page.getByLabel('Paragraph 4', { exact: true }).fill('Tolliver: "Mind the step."')
  const colourOf = (text: string) => page.locator('.ink span', { hasText: text }).evaluate((ink) => getComputedStyle(ink).color)
  expect(await colourOf('"Mind the step."')).toBe(await colourOf('"You are late."'))
  const [typed, shown] = await Promise.all([page.getByLabel('Paragraph 1', { exact: true }), page.locator('.ink').first()].map((part) => part.boundingBox()))
  expect(shown?.height).toBe(typed?.height)
})

test('notes are one tap away while playing and are never part of the reading', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: 'The loading floor' }).click()
  await expect(page.getByRole('heading', { name: 'Your notes' })).toBeVisible()
  await expect(page.getByText('The key is on Tolliver.')).toBeHidden()
  await page.locator('summary', { hasText: 'The side door' }).click()
  await expect(page.getByText('The key is on Tolliver.')).toBeVisible()
})

test('a scene gets its own time, season and weather, and snow brings the winter', async ({ page }) => {
  const server = await useFakeApi(page)
  const scene = () => server.sessions.get('berth-nine')?.scenes.find(({ id }) => id === 'scene-docks')
  await page.goto('/sessions/berth-nine/scenes/scene-docks')
  await page.getByRole('group', { name: 'What it looks like' }).getByText('Street', { exact: true }).click()
  const choose = (group: string, name: string) => page.getByRole('group', { name: group, exact: true }).getByText(name, { exact: true }).click()
  await choose('Time of day', 'Morning')
  await choose('Season', 'Autumn')
  await choose('Weather', 'Snow')
  await expect(page.getByRole('radio', { name: 'Winter', exact: true })).toBeChecked()
  await expect.poll(() => scene()?.atmosphere).toEqual({ time: 'MORNING', season: 'WINTER', weather: 'SNOW' })

  await choose('Season', 'Spring')
  await expect(page.getByRole('radio', { name: 'Clear', exact: true })).toBeChecked()
  await expect.poll(() => scene()?.atmosphere).toEqual({ time: 'MORNING', season: 'SPRING', weather: 'CLEAR' })
  await expect(page.locator('img[src="/scenes/street/morning-spring-clear.avif"]')).toHaveCount(1)
})

test('a scene goes back to the usual look of its place', async ({ page }) => {
  const server = await useFakeApi(page)
  const scene = server.sessions.get('berth-nine')?.scenes.find(({ id }) => id === 'scene-docks')
  if (!scene) throw new Error('No scene')
  Object.assign(scene, { mood: 'STREET', atmosphere: null })
  await page.goto('/sessions/berth-nine/scenes/scene-docks')
  const back = page.getByRole('button', { name: 'Back to the usual look' })
  await expect(page.getByRole('group', { name: 'Season' })).toBeVisible()
  await expect(back).toHaveCount(0)
  const times = page.getByRole('group', { name: 'Time of day' })
  const usual = await times.locator('label:has(:checked)').innerText()
  await times.locator('label:not(:has(:checked))').first().click()
  await expect.poll(() => scene.atmosphere).not.toBeNull()
  await back.click()
  await expect.poll(() => scene.atmosphere).toBeNull()
  await expect(back).toHaveCount(0)
  await expect(times.getByRole('radio', { name: usual, exact: true })).toBeChecked()
  await expect(times.getByRole('radio', { name: usual, exact: true })).toBeFocused()
})

test('only what can be seen in a place is asked about it', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine/scenes/scene-docks')
  const looks = page.getByRole('group', { name: 'What it looks like' })
  await looks.getByText('Indoors', { exact: true }).click()
  await expect(page.getByRole('group', { name: 'Time of day' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Season' })).toHaveCount(0)
  await looks.getByText('Clinical', { exact: true }).click()
  await expect(page.getByRole('group', { name: 'Time of day' })).toHaveCount(0)
})
