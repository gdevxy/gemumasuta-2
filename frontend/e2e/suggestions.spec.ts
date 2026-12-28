import { expect, type Page, test } from '@playwright/test'
import type { Suggestion } from '../src/api/contract'
import { waitingChanges, waitingChangesIn, waitingPerson, waitingScene, waitingSession, waitingStory } from '../src/test/data/suggestions'
import type { FakeServer } from '../src/test/server'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES } from './helpers'

const wait = (server: FakeServer, ...suggestions: Suggestion[]) => {
  for (const suggestion of suggestions) server.suggestions.set(suggestion.id, structuredClone(suggestion))
}
const grow = (server: FakeServer, id: string, patch: (now: Suggestion) => Partial<Suggestion>) => {
  const now = server.suggestions.get(id)
  if (!now) throw new Error('Nothing waits')
  server.suggestions.set(id, { ...now, ...patch(now), version: now.version + 1 })
}
const openPart = (page: Page, name: string) => page.locator('summary', { hasText: name }).click()
const fits = async (page: Page) => {
  await expectNoSidewaysScroll(page)
  await expectComfortableTargets(page)
}
/** However tall the bar has become. */
const expectMessageAboveBar = async (page: Page) => {
  for (const name of ['Keep it', 'Not this']) await page.getByRole('button', { name }).click({ trial: true })
  await page.getByRole('button', { name: 'Undo' }).click({ trial: true })
  const message = await page.getByRole('button', { name: 'Undo' }).locator('..').boundingBox()
  const bar = await page.getByRole('button', { name: 'Keep it' }).locator('../..').boundingBox()
  if (!message || !bar) throw new Error('Nothing is shown')
  expect(message.y + message.height).toBeLessThanOrEqual(bar.y)
}
const LONG = 'Donaudampfschifffahrtsgesellschaft'.repeat(6)

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport })

    test('what waits is on the page with all stories, and nothing is said when nothing waits', async ({ page }) => {
      const server = await useFakeApi(page)
      await page.goto('/')
      await expect(page.getByRole('link', { name: 'The Harmon Files' })).toBeVisible()
      await expect(page.getByText('Waiting for you')).toHaveCount(0)

      wait(server, waitingPerson(), waitingStory(), waitingSession())
      await page.reload()
      const waiting = page.getByRole('region', { name: 'Waiting for you' })
      await expect(waiting.getByRole('listitem')).toHaveCount(3)
      const person = waiting.getByRole('listitem').filter({ hasText: 'Mira Voss' })
      await expect(person).toContainText('From Claude, today')
      await expect(person).toContainText('brings 1 secret')
      await expect(person).toContainText('The Harmon Files')
      await expect(waiting.getByRole('listitem').filter({ hasText: 'The Quiet Shift' })).toContainText('new story')
      await expect(waiting.getByRole('listitem').last()).toContainText('From Claude, yesterday')
      await fits(page)
      await picture(page, `waiting-${size}`)
      await person.getByRole('link', { name: 'Read it' }).click()
      await expect(page).toHaveURL(/\/suggestions\/waiting-person$/)
    })

    test('a suggested story is read, changed and kept', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingStory())
      await page.goto('/suggestions/waiting-story')
      await expect(page.getByText('From Claude, today')).toBeVisible()
      await expect(page.getByLabel('Title of the story')).toHaveValue('The Quiet Shift')
      await fits(page)
      await picture(page, `suggestion-story-${size}`)

      await page.getByLabel('Title of the story').fill('The Loud Shift')
      await openPart(page, 'Gus')
      await page.getByRole('button', { name: /^Leave Gus.* out$/ }).click()
      await expect(page.locator('summary', { hasText: 'Gus' })).toHaveCount(0)
      await page.getByRole('button', { name: 'Undo' }).click()
      await page.getByRole('button', { name: 'Leave secret 2 out' }).click()
      await openPart(page, 'Mood Pumping Station 3')
      await page.getByLabel('Name of the scene').filter({ visible: true }).fill('The pumps')
      await expect(page.getByRole('group', { name: /^Map: / }).filter({ visible: true })).toBeVisible()
      await fits(page)
      await picture(page, `suggestion-story-open-${size}`)
      await page.getByRole('button', { name: 'Keep it' }).click()

      await expect(page).toHaveURL(/\/sessions\/session-new/)
      await expect(page.getByRole('link', { name: 'The Loud Shift' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'The pumps' }).first()).toBeVisible()
      const world = [...server.worlds.values()].at(-1)
      expect(world?.people).toHaveLength(waitingStory().people.length)
      expect(world?.secrets).toHaveLength(waitingStory().secrets.length - 1)
      expect(server.suggestions.size).toBe(0)
    })

    test('a suggested session is read and kept', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingSession())
      await page.goto('/suggestions/waiting-session')
      await expect(page.getByLabel('Title of the session')).toHaveValue('The ninth floor')
      await openPart(page, 'The Thursday group')
      await expect(page.getByText(/^With Maren Dace and Mira Voss/)).toBeVisible()
      await page.getByLabel('How the session opens').fill('It rains again.')
      await openPart(page, "What's left of Harmon Tower")
      await page.getByRole('button', { name: "Leave What's left of Harmon Tower out" }).click()
      await fits(page)
      await picture(page, `suggestion-session-${size}`)
      await page.getByRole('button', { name: 'Keep it' }).click()
      await expect(page).toHaveURL(/\/sessions\/session-new/)
      await expect(page.getByLabel('How the session opens')).toHaveValue('It rains again.')
      expect([...server.sessions.values()].at(-1)?.scenes.map(({ name }) => name)).toEqual(['The Thursday group', 'Dr. Venn asks for help'])
    })

    test('a suggested scene opens in the script after keeping', async ({ page }) => {
      const server = await useFakeApi(page)
      const scene = structuredClone(waitingScene())
      scene.scenes[0]?.fight?.map.pieces.push({ kind: 'VEHICLE', thing: 'VAN', x: 12, y: 9, w: 5, h: 2, state: 'ABSENT', note: 'Tolliver, if somebody reaches the alarm', variant: null })
      scene.scenes[0]?.fight?.map.rooms.push({ name: 'The office', x: 1, y: 1, w: 3, h: 3, ground: 'WOOD', unexplored: true, raised: false })
      wait(server, scene)
      await page.goto('/suggestions/waiting-scene')
      await expect(page.getByRole('group', { name: 'Map: Loading floor' })).toBeVisible()
      await expect(page.getByText('Van, not here yet: Tolliver, if somebody reaches the alarm')).toBeVisible()
      await fits(page)
      await picture(page, `suggestion-scene-${size}`)
      await page.getByLabel('Name of the scene').fill('Low water')
      await page.getByLabel('Read to begin').fill('It begins with a splash.')
      await page.getByLabel(/^Moment 1/).fill('A gull lands on the crates.')
      await page.getByRole('button', { name: 'Keep it' }).click()
      await expect(page).toHaveURL(/\/sessions\/berth-nine\/scenes\/scene-new/)
      await expect(page.getByLabel('Name of the scene')).toHaveValue('Low water')
      await expect(page.getByLabel('As it starts')).toHaveValue('It begins with a splash.')
      await expect(page.getByLabel('What happens')).toHaveValue('A gull lands on the crates.')
    })

    test('a review is read word by word and kept with one click', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingChanges())
      await page.goto('/')
      const card = page.getByRole('region', { name: 'Waiting for you' }).getByRole('listitem')
      await expect(card).toContainText('11 changes')
      await expect(card).toContainText('to the story itself, Ines Marrow, a secret and 3 more')
      await picture(page, `waiting-changes-${size}`)
      await page.goto('/sessions/berth-nine')
      await expect(page.getByText('Claude suggests 11 changes to this story.')).toBeVisible()
      await page.getByRole('link', { name: 'Read it' }).click()

      await expect(page.getByRole('heading', { level: 1 })).toHaveText('11 changes to The Harmon Files')
      const scene = page.getByRole('region', { name: 'The Wet Match' })
      await expect(scene.getByRole('heading', { name: 'Read aloud, paragraph 3' })).toBeVisible()
      await expect(scene.locator('del', { hasText: 'Switchback' })).toBeVisible()
      await expect(scene.locator('ins', { hasText: 'Tolliver' })).toBeVisible()
      await expect(scene.getByText('3 others stay as before.')).toBeVisible()
      await fits(page)
      await picture(page, `suggestion-changes-${size}`)
      await page.getByRole('button', { name: 'Keep all changes' }).click()

      await expect(page).toHaveURL(/\/sessions\/berth-nine$/)
      const booth = server.sessions.get('berth-nine')?.scenes[0]
      expect(booth?.readAloud[0]).toBe("It's one in the morning, and it has rained on Tacoma since Tuesday.")
      expect(booth?.readAloud).toHaveLength(5)
      expect(booth?.people).toEqual(['ines', 'tolliver'])
      expect(server.worlds.get('harmon')?.campaign.tone).toContain('nobody talks about it afterwards')
      expect(server.suggestions.size).toBe(0)
    })

    test('some changes are left out and the others kept', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingChanges())
      await page.goto('/suggestions/waiting-changes')
      const leave = page.getByRole('button', { name: /^Leave out ?: Read aloud, paragraph 1, The Wet Match$/ })
      await leave.click()
      const back = page.getByRole('button', { name: /^Put back ?: Read aloud, paragraph 1, The Wet Match$/ })
      await expect(back).toBeFocused()
      await expect(page.getByText('Left out. This stays as it is.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Keep 10 of 11 changes' })).toBeEnabled()
      await fits(page)
      await picture(page, `suggestion-changes-left-out-${size}`)
      await back.click()
      await expect(page.getByRole('button', { name: 'Keep all changes' })).toBeVisible()
      await leave.click()
      await page.reload()
      await page.getByRole('button', { name: 'Keep 10 of 11 changes' }).click()
      await expect(page).toHaveURL(/\/sessions\/berth-nine$/)
      const booth = server.sessions.get('berth-nine')?.scenes[0]
      expect(booth?.readAloud[0]).toContain('has been falling')
      expect(booth?.people).toEqual(['ines', 'tolliver'])
    })

    test('a suggested person opens in the story after keeping', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingPerson())
      await page.goto('/campaigns/harmon/people')
      await page.getByRole('link', { name: 'Read it' }).click()
      await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Mira Voss')
      await expect(page.getByText('Flare pistol')).toBeVisible()
      await expect(page.getByText('Initiative', { exact: true })).toBeVisible()
      await fits(page)
      await picture(page, `suggestion-person-${size}`)
      await page.getByLabel('Role').fill('Ferrywoman')
      await page.getByRole('button', { name: 'Keep it' }).click()
      await expect(page).toHaveURL(/\/campaigns\/harmon\/people\/mira$/)
      await expect(page.getByLabel('Role')).toHaveValue('Ferrywoman')
      await expect(page.getByRole('link', { name: 'Read it' })).toHaveCount(0)
    })

    test('a story says that something waits for it', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingPerson())
      await page.goto('/sessions/berth-nine')
      const note = page.getByRole('region', { name: 'Waiting for you' })
      await expect(note).toContainText('Mira Voss')
      await fits(page)
      await picture(page, `waiting-in-story-${size}`)
      await page.goto('/sessions/perfect-day')
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
      await expect(note).toHaveCount(0)

      wait(server, waitingScene())
      await page.goto('/sessions/berth-nine')
      await expect(note).toContainText('2 suggestions')
      await note.getByRole('link').click()
      await expect(page.getByRole('region', { name: 'Waiting for you' }).getByRole('listitem')).toHaveCount(2)
      await page.goto('/sessions/berth-nine/play')
      await expect(page.getByRole('button', { name: 'Start the session' })).toBeVisible()
      await expect(note).toHaveCount(0)
    })

    test('"Not this" can be undone', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingPerson())
      await page.goto('/suggestions/waiting-person')
      await page.getByRole('button', { name: 'Not this' }).click()
      await expect(page.getByRole('heading', { name: 'Your stories' })).toBeVisible()
      await expect(page.getByText('Waiting for you')).toHaveCount(0)
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(page.getByRole('region', { name: 'Waiting for you' })).toBeVisible()
      expect(server.suggestions.size).toBe(1)

      await page.getByRole('link', { name: 'Read it' }).click()
      await page.getByRole('button', { name: 'Not this' }).click()
      await page.mouse.move(0, 0)
      await expect.poll(() => server.suggestions.size, { timeout: 10_000 }).toBe(0)
    })

    test('changes survive a reload of the tab', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingScene())
      await page.goto('/suggestions/waiting-scene')
      await page.getByLabel('Name of the scene').fill('Low water')
      await page.getByRole('button', { name: 'Leave secret 1 out' }).click()
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
      await expectMessageAboveBar(page)
      await page.reload()
      await expect(page.getByLabel('Name of the scene')).toHaveValue('Low water')
      await expect(page.getByText('The boat is already sold')).toHaveCount(0)
      expect(server.suggestions.get('waiting-scene')?.scenes[0]?.name).toBe('The slipway')
    })

    test('something added meanwhile is shown before it is kept', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingSession())
      await page.goto('/suggestions/waiting-session')
      await page.getByLabel('Title of the session').fill('My title')
      const announced = page.getByRole('main').getByRole('status')
      await expect(announced).toBeEmpty()
      const before = await announced.elementHandle()
      grow(server, 'waiting-session', ({ scenes }) => ({ scenes: [...scenes, { ...waitingScene().scenes[0] as Suggestion['scenes'][number], people: [], secrets: [] }] }))
      await page.getByRole('button', { name: 'Keep it' }).click()

      await expect(page.getByText('Claude added something since you opened this. Have a look before you keep it.')).toBeVisible()
      await expect(page.getByText('New: The slipway')).toBeVisible()
      expect(await announced.evaluate((now, then) => now === then, before)).toBe(true)
      await expect(page.getByLabel('Title of the session')).toHaveValue('My title')
      expect(server.suggestions.size).toBe(1)
      await fits(page)
      await picture(page, `suggestion-added-${size}`)
      await page.getByRole('button', { name: 'Show me' }).click()
      await expect(page.locator('summary', { hasText: 'The slipway' })).toBeInViewport()
      await page.getByRole('button', { name: 'Leave The slipway out' }).click()
      await expectMessageAboveBar(page)
      await picture(page, `suggestion-added-undo-${size}`, false)
      await page.getByRole('button', { name: 'Undo' }).click()

      await page.getByRole('button', { name: 'Keep it' }).click()
      await expect(page.getByRole('link', { name: 'The slipway' })).toBeVisible()
      expect([...server.sessions.values()].at(-1)).toMatchObject({ title: 'My title', scenes: { length: 4 } })
    })

    test('one that is gone says so', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, waitingPerson())
      await page.goto('/suggestions/waiting-person')
      await expect(page.getByLabel('Name', { exact: true })).toBeVisible()
      server.suggestions.clear()
      await page.getByRole('button', { name: 'Keep it' }).click()
      await expect(page.getByRole('heading', { name: 'This is not waiting any more' })).toBeVisible()
      await picture(page, `suggestion-gone-${size}`)
      await page.reload()
      await expect(page.getByRole('heading', { name: 'This is not waiting any more' })).toBeVisible()
      expect(server.worlds.get('harmon')?.people.some(({ id }) => id === 'mira')).toBe(false)
      await page.getByRole('link', { name: 'To your stories' }).click()
      await expect(page.getByText('Waiting for you')).toHaveCount(0)
    })

    test('an incomplete one says that somebody was removed', async ({ page }) => {
      const server = await useFakeApi(page)
      wait(server, { ...waitingScene(), incomplete: true })
      await page.goto('/suggestions/waiting-scene')
      await expect(page.getByText('Somebody or something in this was removed. It will be left out.')).toBeVisible()
      await picture(page, `suggestion-incomplete-${size}`)
    })

    test('very long words do not scroll sideways', async ({ page }) => {
      const server = await useFakeApi(page)
      const [scene] = waitingScene().scenes
      const [person] = waitingPerson().people
      if (!scene?.fight || !person) throw new Error('Nothing to stretch')
      const detail = { what: LONG, text: LONG }
      const line = { topic: LONG, say: LONG, how: LONG }
      const { fight } = scene
      wait(server, {
        ...waitingStory(),
        from: LONG,
        story: { title: LONG, premise: LONG, tone: LONG },
        secrets: [{ id: 'long', text: LONG }],
        people: [{ ...person, name: LONG, role: LONG, look: LONG, voice: LONG, hello: LONG, wants: LONG, fears: LONG, never: LONG, gear: LONG, ask: [line], push: [line], sheet: { clearance: LONG }, skills: [{ name: LONG, level: LONG }], attacks: [{ name: LONG, effect: LONG }] }],
        session: { title: LONG, recap: LONG, opening: LONG, timeline: [{ at: LONG, what: LONG }] },
        scenes: [{
          ...scene, name: LONG, place: LONG, readAloud: [LONG], lookCloser: [detail], notes: [detail], moments: [LONG], people: ['mira'], secrets: ['long'],
          fight: { ...fight, name: LONG, begin: LONG, plan: LONG, twist: LONG, endings: [{ when: LONG, text: LONG }], foes: fight.foes.map((foe) => ({ ...foe, name: LONG })),
            map: { ...fight.map, pieces: fight.map.pieces.map((piece) => ({ ...piece, note: LONG })), rooms: [{ name: LONG, x: 1, y: 1, w: 3, h: 3, ground: 'WOOD', unexplored: true, raised: true }] } },
        }],
      }, { ...waitingPerson(), from: LONG, people: [{ ...person, name: LONG }] })
      await page.goto('/')
      await expect(page.getByRole('region', { name: 'Waiting for you' })).toBeVisible()
      await fits(page)
      await page.goto('/campaigns/harmon/people')
      await expect(page.getByRole('region', { name: 'Waiting for you' })).toBeVisible()
      await fits(page)
      await page.goto('/suggestions/waiting-story')
      await expect(page.locator('summary')).toHaveCount(2)
      for (const summary of await page.locator('summary').all()) await summary.click()
      await expect(page.locator('details[open]')).toHaveCount(2)
      await expect(page.getByText('On the map')).toBeVisible()
      await fits(page)
      await picture(page, `suggestion-long-${size}`)
    })
  })
}

test('keeping that fails says why, and can be tried again', async ({ page }) => {
  const server = await useFakeApi(page)
  wait(server, waitingPerson())
  server.fail('POST', /keep/, 422, { detail: 'This person needs a name.' })
  await page.goto('/suggestions/waiting-person')
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByRole('alert')).toContainText('This person needs a name.')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page).toHaveURL(/\/people\/mira$/)
})

test('before the server knows about suggestions, nothing waits', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('GET', /suggestions/, 404, { times: 100 })
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'The Harmon Files' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText('Waiting for you')).toHaveCount(0)
})

test('what waited for a session or a story goes with it', async ({ page }) => {
  const server = await useFakeApi(page)
  wait(server, waitingPerson(), waitingScene())
  await page.goto('/sessions/berth-nine')
  await page.getByRole('button', { name: 'Add a session' }).click()
  await expect(page).toHaveURL(/session-new/)
  await expect(page.getByRole('region', { name: 'Waiting for you' })).toContainText('2 suggestions')
  await page.getByRole('button', { name: 'Remove session 1' }).click()
  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByRole('region', { name: 'Waiting for you' })).toContainText('Mira Voss')

  await page.getByRole('link', { name: 'Stories', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Waiting for you' })).toBeVisible()
  await page.getByRole('button', { name: 'Remove The Harmon Files' }).click()
  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByText('Waiting for you')).toHaveCount(0)
})

test('a text that became a different one meanwhile is only replaced when the game master says so', async ({ page }) => {
  const server = await useFakeApi(page)
  const review = waitingChanges()
  const before = server.sessions.get('berth-nine')?.scenes[0]?.readAloud[0]
  wait(server, review)
  await page.goto('/suggestions/waiting-changes')
  await expect(page.getByRole('button', { name: 'Keep all changes' })).toBeVisible()
  const now = structuredClone(review)
  for (const { changes } of now.changed) {
    for (const change of changes) if (change.id === 'first') Object.assign(change, { state: 'CHANGED_SINCE', now: [['It is late, and it rains on Tacoma.']] })
  }
  server.suggestions.set(review.id, { ...now, seen: 2 })

  await page.getByRole('button', { name: 'Keep all changes' }).click()
  await expect(page.getByRole('alert')).toContainText('nothing is kept yet')
  await expect(page.getByText('You wrote something else here since Claude read it.')).toBeVisible()
  await picture(page, 'suggestion-changes-edited')
  await page.getByRole('button', { name: 'Show me' }).click()
  await expect(page.getByText('You wrote something else here since Claude read it.')).toBeInViewport()
  await page.getByRole('button', { name: /^Use it anyway/ }).click()
  await expect(page.getByText('This replaces what you wrote since Claude read it.')).toBeVisible()
  await page.getByRole('button', { name: /^Leave out ?: Read aloud, paragraph 1/ }).click()
  await page.getByRole('button', { name: 'Keep 10 of 11 changes' }).click()
  await expect(page).toHaveURL(/\/sessions\/berth-nine$/)
  expect(server.sessions.get('berth-nine')?.scenes[0]?.readAloud[0]).toBe(before)
})

test('a long text shows what is around a change, and all of it when asked', async ({ page }) => {
  const server = await useFakeApi(page)
  const review = waitingChanges()
  const sentence = 'The rain runs down the walls of the yard and makes them sound hollow. '
  const text = `${sentence.repeat(6)}The ship is dark. ${LONG} ${sentence.repeat(6)}`
  const [thing] = review.changed
  if (!thing) throw new Error('Nothing changes')
  wait(server, { ...review, changed: [{ ...thing, changes: [{ id: 'tone', field: 'TONE', row: null, state: 'FITS', now: [[text]], after: [[text.replace('dark', 'burning')]], reason: '' }] }] })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/suggestions/waiting-changes')
  const main = page.getByRole('main')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 change to The Harmon Files')
  await expect(main).not.toContainText(sentence.repeat(3))
  await page.getByRole('button', { name: 'Show all of it' }).click()
  await expect(main).toContainText(sentence.repeat(3).trim())
  await fits(page)
  await expect(page.getByRole('button', { name: 'Keep this change' })).toBeEnabled()
  await page.getByRole('button', { name: /^Leave out/ }).click()
  await expect(page.getByRole('button', { name: 'Nothing to keep' })).toBeDisabled()
  await page.getByRole('button', { name: 'Not this' }).click()
  await expect(page.getByText('Discarded', { exact: true })).toBeVisible()
})

for (const { game, campaign, session } of STORIES) {
  test(`changes to a story of ${game} can be told apart`, async ({ page }) => {
    const server = await useFakeApi(page)
    const world = server.worlds.get(campaign)
    const evening = server.sessions.get(session)
    if (!world || !evening) throw new Error('No story')
    const review = waitingChangesIn(world, evening)
    wait(server, review)
    await page.goto(`/suggestions/${review.id}`)
    await expect(page.getByRole('button', { name: 'Keep 2 of 3 changes' })).toBeVisible()
    await expect(page.getByText('What this is about is not in your story any more.')).toBeVisible()
    await picture(page, `suggestion-changes-${game}`)
  })
}
