import { expect, type Page, test } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, SIZES, STORIES } from './helpers'

const SCENE = '/sessions/berth-nine/scenes/scene-floor'
const PLAY = '/sessions/berth-nine/play'
const CREATURES: Record<string, string> = { shadowrun: 'lamp eater', paranoia: 'stamp hound', 'fifth-edition': 'flour ghost', 'draw-steel': 'stone toad', vampire: 'curtain moth' }

const field = (page: Page) => page.getByRole('combobox', { name: 'Look it up' })
const answer = (page: Page) => page.getByRole('region', { name: 'Short answer' })
const askButton = (page: Page) => page.getByRole('button', { name: /^Ask your books/ })
const asked = (server: Awaited<ReturnType<typeof useFakeApi>>, path: string) => server.requests.filter((request) => request.path === path)

async function type(page: Page, words: string, path = SCENE) {
  await page.goto(path)
  await page.getByRole('button', { name: 'Look it up' }).click()
  await field(page).fill(words)
}

async function enterScene(page: Page, name = 'The Wet Match') {
  await page.goto(PLAY)
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name }).click()
  await expect(page.getByRole('region', { name, exact: true })).toBeVisible()
}

async function askInPlay(page: Page, question: string) {
  await page.getByLabel('What happened, or your question').last().fill(question)
  await page.getByRole('button', { name: 'Help me' }).click()
  return page.getByRole('article', { name: question })
}

async function bring(page: Page, name: string, path = SCENE) {
  await type(page, name.toLowerCase(), path)
  await page.getByRole('option', { name: `Bring into the story: ${name}` }).click()
  return page.getByRole('dialog', { name: 'Bring into the story' })
}

test.describe('asking the books', () => {
  test('Enter asks a question once, and typing never does', async ({ page }) => {
    const server = await useFakeApi(page)
    await type(page, '')
    await field(page).pressSequentially('how does grappling work?', { delay: 15 })
    await expect(askButton(page)).toBeVisible()
    await expect(page.getByRole('option', { name: /Grappling/ }).first()).toBeVisible()
    expect(asked(server, '/assistant/look-up')).toHaveLength(0)
    await page.keyboard.press('Enter')
    await expect(answer(page)).toContainText('Whoever has more holds on.')
    await expect(answer(page).getByRole('list', { name: 'How it is done' }).getByRole('listitem')).toHaveCount(3)
    await page.keyboard.press('Enter')
    await expect(field(page)).toBeVisible()
    expect(asked(server, '/assistant/look-up').map(({ body }) => body)).toEqual([{ game: 'shadowrun-6e', campaignId: 'harmon', question: 'how does grappling work?' }])
  })

  test('results do not move under a hand that is already there', async ({ page }) => {
    const server = await useFakeApi(page)
    await type(page, 'how does grappling work?')
    await askButton(page).waitFor()
    server.slowDown(/look-up/, 700)
    await page.keyboard.press('Enter')
    await expect(answer(page).getByRole('button', { name: 'Stop' })).toBeVisible()
    const first = page.getByRole('option').first()
    const before = await first.boundingBox()
    await first.hover()
    await expect(answer(page)).toContainText('Take hold of a sleeve')
    await expect(answer(page).getByRole('button', { name: 'All of the answer' })).toBeVisible()
    expect(await first.boundingBox()).toEqual(before)
    await field(page).hover()
    await expect.poll(async () => (await first.boundingBox())?.y).toBeGreaterThan(before?.y ?? 0)
  })

  test('results chosen with the keys stay where they are, until the keys leave them', async ({ page }) => {
    const server = await useFakeApi(page)
    await type(page, 'who pays the harbour?')
    await askButton(page).waitFor()
    server.slowDown(/look-up/, 700)
    await page.keyboard.press('Enter')
    await expect(answer(page).getByRole('button', { name: 'Stop' })).toBeVisible()
    await page.keyboard.press('ArrowDown')
    const chosen = page.locator('[role=option][aria-selected=true]')
    const before = await chosen.boundingBox()
    await expect(answer(page)).toContainText("Your books don't say")
    expect(await chosen.boundingBox()).toEqual(before)
    await page.keyboard.press('ArrowUp')
    await expect.poll(async () => (await page.getByRole('option').first().boundingBox())?.y).toBeLessThan(before?.y ?? 0)
  })

  test('an answer takes no more room than it needs, and is cut between two parts', async ({ page }) => {
    const server = await useFakeApi(page)
    const spare = () => answer(page).evaluate((section) => section.getBoundingClientRect().bottom - (section.lastElementChild?.lastElementChild?.getBoundingClientRect().bottom ?? 0))
    server.fail('POST', /look-up/, 429, { detail: 'It starts fresh tomorrow.' })
    await type(page, 'how does grappling work?')
    await askButton(page).click()
    await expect(answer(page).getByRole('alert')).toBeVisible()
    await expect.poll(spare).toBeLessThan(2)
    await type(page, 'who pays the harbour?')
    await askButton(page).click()
    await expect(answer(page)).toContainText("Your books don't say")
    await expect.poll(spare).toBeLessThan(2)
    await type(page, 'how does grappling work?')
    await askButton(page).click()
    const all = answer(page).getByRole('button', { name: 'All of the answer' })
    await expect(all).toBeVisible()
    await expect(answer(page).locator('[class*=mask-]')).toHaveCount(0)
    await all.click()
    await expect(all).toHaveCount(0)
    await expect.poll(spare).toBeLessThan(2)
  })

  test('a page button opens the page with the words marked, and the answer waits to be read again', async ({ page }) => {
    const server = await useFakeApi(page)
    await type(page, 'how does grappling work?')
    await askButton(page).click()
    await answer(page).getByRole('button', { name: 'Page 4 of The Lantern Road' }).first().click()
    const reader = page.getByRole('complementary', { name: 'Your book' })
    await expect(reader.getByRole('group', { name: 'Page 4', exact: true }).locator('canvas')).toBeVisible()
    await expect(reader.getByText('how does grappling work?')).toBeVisible()
    await page.getByRole('button', { name: 'Look it up' }).click()
    await page.getByRole('option', { name: 'how does grappling work?' }).click()
    await expect(answer(page)).toContainText('Take hold of a sleeve')
    expect(asked(server, '/assistant/look-up')).toHaveLength(1)
  })

  test('another question calls off the one before', async ({ page }) => {
    const server = await useFakeApi(page)
    server.slowDown(/look-up/, 5_000)
    await type(page, 'how does grappling work?')
    await askButton(page).waitFor()
    const calledOff = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/assistant/look-up'))
    await page.keyboard.press('Enter')
    await expect(answer(page)).toBeVisible()
    await field(page).fill('how does grappling')
    await calledOff
    await expect(answer(page)).toHaveCount(0)
    await expect(askButton(page)).toBeVisible()
    expect(asked(server, '/assistant/look-up')).toHaveLength(1)
  })

  test('the name of a rule still opens its page with Enter, and the arrow up reaches the question', async ({ page }) => {
    const server = await useFakeApi(page)
    await type(page, 'grappling')
    await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowUp')
    await expect(page.locator('[role=option][aria-selected=true]')).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(answer(page)).toContainText('Take hold of a sleeve')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('complementary', { name: 'Your book' })).toBeVisible()
    expect(asked(server, '/assistant/look-up')).toHaveLength(1)
  })

  test('books that say nothing name the nearest pages', async ({ page }) => {
    await useFakeApi(page)
    await type(page, 'who pays the harbour?')
    await askButton(page).click()
    await expect(answer(page)).toContainText("Your books don't say")
    await expect(answer(page).getByRole('button', { name: /^Page / }).first()).toBeVisible()
    await field(page).fill('why is xyzzy so quux?')
    await askButton(page).click()
    await expect(answer(page)).toContainText('no page comes close')
  })

  test('a used up day and a silent assistant say so, and the results stay', async ({ page }) => {
    const server = await useFakeApi(page)
    server.fail('POST', /look-up/, 503, { detail: 'Gemini is not answering right now.' })
    await type(page, 'how does grappling work?')
    await askButton(page).click()
    await expect(answer(page).getByRole('alert')).toContainText('Gemini is not answering right now.')
    await expect(page.getByRole('option').first()).toBeVisible()
    server.fail('POST', /look-up/, 429, { detail: 'It starts fresh tomorrow.' })
    await answer(page).getByRole('button', { name: 'Try again' }).click()
    await expect(answer(page).getByRole('alert')).toContainText('It starts fresh tomorrow.')
    await expect(answer(page).getByRole('button', { name: 'Try again' })).toHaveCount(0)
    expect(asked(server, '/assistant/look-up')).toHaveLength(2)
  })

  test('without a key there are only results, and one quiet hint once', async ({ page }) => {
    await useFakeApi(page, { keys: {} })
    await type(page, 'how does grappling work?')
    await expect(page.getByText('Your books can also answer in a few words.')).toBeVisible()
    await expect(askButton(page)).toHaveCount(0)
    await type(page, 'grappling')
    await expect(page.getByRole('option').first()).toBeVisible()
    await expect(page.getByText('Your books can also answer in a few words.')).toHaveCount(0)
  })

  test('an older server only takes the question away', async ({ page }) => {
    await useFakeApi(page, { answers: false })
    await type(page, 'how does grappling work?')
    await askButton(page).click()
    await expect(askButton(page)).toHaveCount(0)
    await expect(answer(page)).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await field(page).fill('lamp eater')
    await expect(page.getByRole('option').first()).toContainText('Lamp eater')
    await expect(page.getByText('Bring into the story')).toHaveCount(0)
    await expect(askButton(page)).toHaveCount(0)
  })
})

test.describe('what is there to be taken', () => {
  test('goes into the notes thing by thing, and is still taken after a reload', async ({ page }) => {
    const server = await useFakeApi(page)
    await enterScene(page)
    const card = await askInPlay(page, 'What do they find on the body?')
    await expect(card.getByText('Made up', { exact: true })).toHaveCount(3)
    await expect(card.getByRole('button', { name: 'Page 6 of The Lantern Road' })).toBeVisible()
    const lamp = card.getByRole('button', { name: 'Take Broken lamp' })
    await lamp.focus()
    await page.keyboard.press('Enter')
    await expect(card.getByRole('button', { name: 'Taken: Broken lamp' })).toBeFocused()
    await page.keyboard.press('Enter')
    const [evening] = [...server.evenings.values()]
    await expect.poll(() => evening?.log).toEqual(['They took Broken lamp (1). Still warm. Worth a round of soup to the right person.'])

    await page.reload()
    await expect(card.getByRole('button', { name: 'Taken: Broken lamp' })).toBeVisible()
    await card.getByRole('button', { name: 'Take the rest' }).click()
    await expect(card.getByRole('button', { name: 'They have it all' })).toBeVisible()
    await expect.poll(() => evening?.log).toHaveLength(4)
    await card.getByRole('button', { name: 'It happened' }).click()
    await expect(card).toContainText('It happened.')
    await expect(card).not.toContainText('still there')
  })

  test('something that could not be written down is offered again', async ({ page }) => {
    const server = await useFakeApi(page)
    await enterScene(page)
    const card = await askInPlay(page, 'What do they find on the body?')
    server.fail('POST', /finds/, 500)
    await card.getByRole('button', { name: 'Take Net knots' }).click()
    await expect(page.getByText(/^Not saved/)).toBeVisible()
    await expect(card.getByRole('button', { name: 'Take Net knots' })).toBeVisible()
  })

  for (const [server, answers] of [['a question that is not about things', true], ['an older server', false]] as const) {
    test(`${server} brings words alone`, async ({ page }) => {
      await useFakeApi(page, { answers })
      await enterScene(page)
      const card = await askInPlay(page, answers ? 'They call the police' : 'What do they find on the body?')
      await expect(card.getByRole('button', { name: 'It happened' })).toBeEnabled()
      await expect(card.getByRole('region', { name: 'What is there' })).toHaveCount(0)
    })
  }

  test('is asked for beside somebody who is out, and once more after the fight', async ({ page }) => {
    const server = await useFakeApi(page)
    await enterScene(page, 'The loading floor')
    await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
    await page.getByRole('button', { name: /Sarge/ }).first().click()
    const sarge = page.getByRole('region', { name: 'Sarge' })
    await expect(sarge.getByRole('button', { name: 'What they carry' })).toHaveCount(0)
    await sarge.getByRole('button', { name: 'Out of the fight', exact: true }).click()
    await sarge.getByRole('button', { name: 'What they carry' }).click()
    const drawer = page.getByRole('dialog', { name: 'Sarge' })
    await drawer.getByRole('button', { name: 'Take Cold credstick' }).click()
    await expect(drawer.getByRole('button', { name: 'Taken: Cold credstick' })).toBeVisible()
    await drawer.getByRole('button', { name: 'Close' }).click()
    await sarge.getByRole('button', { name: 'What they carry' }).click()
    await expect(drawer.getByRole('button', { name: 'Taken: Cold credstick' })).toBeVisible()
    expect(asked(server, '/assistant/cue')).toHaveLength(1)
    await drawer.getByRole('button', { name: 'Close' }).click()

    await page.getByRole('button', { name: /Crossword/ }).first().click()
    await page.getByRole('region', { name: 'Crossword' }).getByRole('button', { name: 'Out of the fight', exact: true }).click()
    await page.getByRole('button', { name: 'It ends another way' }).click()
    await page.getByRole('button', { name: 'End the fight' }).click()
    const likely = page.getByRole('button', { name: /^What do they find on .*(Sarge|Crossword) and (Sarge|Crossword)\?$/ })
    await likely.click()
    await expect(page.getByRole('region', { name: 'What is there' }).first()).toBeVisible()
    await expect(likely).toHaveCount(0)
  })
})

test.describe('somebody from a book', () => {
  test('is looked at, changed, kept with their page, and put into the prepared fight', async ({ page }) => {
    const server = await useFakeApi(page)
    const dialog = await bring(page, 'Rope rat')
    await dialog.getByLabel('Role').fill('It steals the knots of the harbour')
    expect(server.worlds.get('harmon')?.people.some(({ name }) => name === 'Rope rat')).toBe(false)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await bring(page, 'Rope rat', SCENE)
    await expect(dialog.getByLabel('Role')).toHaveValue('It steals the knots of the harbour')
    await dialog.getByRole('button', { name: 'Keep Rope rat' }).click()

    const kept = page.getByRole('dialog', { name: 'Rope rat' })
    await expect(kept.getByText('Now in your story')).toBeVisible()
    const person = server.worlds.get('harmon')?.people.find(({ name }) => name === 'Rope rat')
    expect(person).toMatchObject({ role: 'It steals the knots of the harbour', source: { book: 'Harbour Creatures', page: 4, printed: '2' } })
    await kept.getByRole('button', { name: 'How many: more' }).click()
    await kept.getByRole('button', { name: 'Add 2' }).click()
    await expect(kept.getByRole('status').filter({ hasText: '2 of Rope rat are in the fight' })).toBeVisible()
    const foes = server.sessions.get('berth-nine')?.scenes.find(({ id }) => id === 'scene-floor')?.fight?.foes
    expect(foes?.filter(({ personId }) => personId === person?.id).map(({ name }) => name)).toEqual(['Rope rat 1', 'Rope rat 2'])

    await kept.getByRole('link', { name: 'Open Rope rat' }).click()
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Rope rat')
    await page.getByRole('button', { name: 'Page 2 of Harbour Creatures' }).click()
    await expect(page.getByRole('complementary', { name: 'Your book' }).getByRole('group', { name: 'Page 2', exact: true }).locator('canvas')).toBeVisible()
  })

  test('joins the fight that is running, and is not read twice', async ({ page }) => {
    const server = await useFakeApi(page)
    await enterScene(page, 'The loading floor')
    await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
    await expect(page.getByRole('region', { name: 'Turns' })).toBeVisible()
    const address = new URL(page.url()).pathname
    await (await bring(page, 'Lamp eater', address)).getByRole('button', { name: 'Keep Lamp eater' }).click()
    const kept = page.getByRole('dialog', { name: 'Lamp eater' })
    await expect(kept.getByText('In the fight that is running')).toBeVisible()
    await kept.getByRole('button', { name: 'Add one' }).click()
    await expect(kept.getByText(/on the map, hidden from the table/)).toBeVisible()
    expect([...server.battles.values()][0]?.combatants.filter(({ name }) => name === 'Lamp eater')).toMatchObject([{ hidden: true, side: 'FOES' }])

    await type(page, 'lamp eater', address)
    await page.getByRole('option', { name: 'Bring into the story: Lamp eater' }).click()
    await expect(kept.getByText('Already in your story')).toBeVisible()
    expect(asked(server, '/assistant/from-book')).toHaveLength(1)
  })

  test('is asked for by name where the page has nobody, and can be written by hand', async ({ page }) => {
    const server = await useFakeApi(page)
    await type(page, 'the toll keeper')
    await page.getByRole('option', { name: /The toll keeper/ }).first().click()
    await page.getByRole('button', { name: 'Bring somebody on this page into the story' }).click()
    const dialog = page.getByRole('dialog', { name: 'Bring into the story' })
    await expect(dialog.getByRole('alert')).toContainText('Nobody is described on this page.')
    await dialog.getByLabel('What the page calls them').fill('Toll keeper')
    await dialog.getByRole('button', { name: 'Look again' }).click()
    await expect(dialog.getByRole('alert')).toContainText("Toll keeper isn't on this page.")
    await dialog.getByRole('button', { name: 'Fill them in myself' }).click()
    await dialog.getByRole('button', { name: 'Keep Toll keeper' }).click()
    await expect(page.getByText('Now in your story')).toBeVisible()
    expect(server.worlds.get('harmon')?.people.at(-1)).toMatchObject({ name: 'Toll keeper', source: { book: 'The Lantern Road' } })
  })

  test('says kindly what it takes when there is no key', async ({ page }) => {
    const server = await useFakeApi(page, { keys: {} })
    const dialog = await bring(page, 'Lamp eater')
    await expect(dialog.getByRole('link', { name: 'Add an AI key' })).toBeVisible()
    await dialog.getByRole('button', { name: 'Fill them in myself' }).click()
    await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('Lamp eater')
    expect(asked(server, '/assistant/from-book')).toHaveLength(0)
  })

  test('loses the way to the page when the book is gone', async ({ page }) => {
    const server = await useFakeApi(page)
    await (await bring(page, 'Lamp eater')).getByRole('button', { name: 'Keep Lamp eater' }).click()
    await expect(page.getByText('Now in your story')).toBeVisible()
    server.library.shelf.delete('book-the-lantern-road')
    const person = server.worlds.get('harmon')?.people.at(-1)
    await page.goto(`/campaigns/harmon/people/${person?.id}`)
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Lamp eater')
    await expect(page.getByText('From your book')).toHaveCount(0)
  })
})

for (const { game, session, scene } of STORIES) {
  for (const { name, width, height } of SIZES) {
    test(`everything from the books of ${game} fits a ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await useFakeApi(page)
      const fits = async () => { await expectNoSidewaysScroll(page); await expectComfortableTargets(page) }
      await type(page, 'how does grappling work?', `/sessions/${session}/scenes/${scene}`)
      await askButton(page).click()
      await expect(answer(page).getByRole('list', { name: 'Exceptions' })).toBeAttached()
      await fits()
      await field(page).fill(CREATURES[game] ?? '')
      await expect(page.getByRole('option').first()).toContainText(new RegExp(CREATURES[game] ?? '', 'i'))
      await fits()
      await page.getByRole('option', { name: /^Bring into the story/ }).first().click()
      await expect(page.getByRole('button', { name: /^Keep / })).toBeInViewport()
      await fits()
      await page.getByRole('button', { name: /^Keep / }).click()
      await expect(page.getByText('Now in your story')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Add one' })).toBeVisible()
      await fits()
      await page.goto(`/sessions/${session}/play`)
      await page.getByRole('button', { name: 'Start the session' }).click()
      const second = page.getByRole('navigation', { name: 'Scenes' }).getByRole('button').nth(1)
      await second.click()
      await expect(second).toHaveAttribute('aria-current', 'true')
      await expect((await askInPlay(page, 'What is on the body?')).getByRole('button', { name: /^Take / }).nth(1)).toBeVisible()
      await fits()
    })
  }
}
