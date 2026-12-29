import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { musicIdeas, musicOfAScene, musicOfAStory } from '../src/test/data/music'
import type { FakeServer } from '../src/test/server'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES } from './helpers'

const BASE = '/sessions/berth-nine'
const VIDEO = 'https://www.youtube-nocookie.com/embed/aaaaaaaaaaa?autoplay=1&loop=1&playsinline=1&playlist=aaaaaaaaaaa'

const dock = (page: Page) => page.getByRole('region', { name: 'Music that plays' })
const player = (page: Page) => dock(page).locator('iframe')
const dialog = (page: Page) => page.getByRole('dialog')
const scenes = (page: Page) => page.getByRole('navigation', { name: 'Scenes' })
const atAGlance = (page: Page) => page.getByRole('complementary', { name: 'At a glance' })

/** Everything the page asked of others. */
const askedElsewhere = (page: Page) => {
  const asked: string[] = []
  page.context().on('request', (request) => { if (/youtu|spotify/.test(new URL(request.url()).hostname)) asked.push(request.url()) })
  return asked
}

const sceneOf = (server: FakeServer, story = STORIES[0]) => {
  const scene = server.sessions.get(story?.session ?? '')?.scenes.find(({ id }) => id === story?.scene)
  if (!scene) throw new Error('No such scene')
  return scene
}

function withMusic(server: FakeServer) {
  for (const story of STORIES) {
    sceneOf(server, story).music = structuredClone(musicOfAScene)
    const world = server.worlds.get(story.campaign)
    if (world) world.campaign.music = structuredClone(musicOfAStory)
  }
  return server
}

async function startPlaying(page: Page, story = STORIES[0]) {
  await page.goto(`/sessions/${story?.session}/play`)
  await page.getByRole('button', { name: 'Start the session' }).click()
  await expect(scenes(page)).toBeVisible()
}

async function goToTheScene(page: Page, server: FakeServer, story = STORIES[0]) {
  await scenes(page).getByRole('button', { name: sceneOf(server, story).name }).click()
  await expect(page.getByRole('heading', { level: 1, name: sceneOf(server, story).name })).toBeVisible()
}

const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()

test.describe('preparing', () => {
  test('a pasted link plays right here, and nobody hears of it before', async ({ page }) => {
    const asked = askedElsewhere(page)
    const server = await useFakeApi(page)
    await page.goto(`${BASE}/scenes/scene-floor`)
    await page.getByRole('button', { name: 'Add a piece' }).click()
    await dialog(page).getByLabel('Its address, if you have it').fill('https://youtu.be/aaaaaaaaaaa?si=somebody')
    await expect(dialog(page).getByText('A video on YouTube. It plays right here.')).toBeVisible()
    await dialog(page).getByLabel('Title').fill('Rain on the roof')
    await dialog(page).getByText('In the fight').click()
    await dialog(page).getByRole('button', { name: 'Add it' }).click()
    await expect(page.getByRole('list', { name: 'In the fight' })).toContainText('Rain on the roof')
    await saved(page)
    expect(sceneOf(server).music).toMatchObject([{ title: 'Rain on the roof', by: '', link: 'https://youtu.be/aaaaaaaaaaa?si=somebody', during: 'FIGHT' }])
    expect(asked).toEqual([])

    await page.getByRole('button', { name: 'Play Rain on the roof' }).click()
    await expect(player(page)).toHaveAttribute('src', VIDEO)
    await expect(player(page)).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
    await expect(player(page)).not.toHaveAttribute('sandbox', /top-navigation|forms|modals/)
    await expect.poll(() => asked).toEqual([VIDEO])
  })

  test('a name is enough, and its address can come later', async ({ page }) => {
    const server = await useFakeApi(page)
    await page.goto(BASE)
    await page.getByRole('button', { name: 'Add a piece' }).click()
    await expect(dialog(page).getByRole('button', { name: 'Add it' })).toBeDisabled()
    await dialog(page).getByLabel('Title').fill('Tears in Rain')
    await dialog(page).getByLabel('Who it is by').fill('Vangelis')
    await page.keyboard.press('Enter')
    await expect(dialog(page)).toBeHidden()

    const search = page.getByRole('link', { name: 'Find Tears in Rain Vangelis on YouTube' })
    await expect(search).toHaveAttribute('href', 'https://www.youtube.com/results?search_query=Tears+in+Rain+Vangelis')
    await expect(search).toHaveAttribute('rel', 'noreferrer')
    const tab = page.waitForEvent('popup')
    await search.click()
    await (await tab).close()

    await page.getByRole('button', { name: 'Paste the address of Tears in Rain' }).click()
    const address = page.getByLabel('Address of Tears in Rain')
    await expect(address).toBeFocused()
    await address.fill('tears in rain')
    await page.keyboard.press('Enter')
    await expect(page.getByText('It begins with https://')).toBeVisible()
    await address.fill('https://open.spotify.com/intl-de/track/aaaaaaaaaaaaaaaaaaaaaa')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Play Tears in Rain' })).toBeVisible()
    await saved(page)
    expect(server.worlds.get('harmon')?.campaign.music).toMatchObject([{ title: 'Tears in Rain', by: 'Vangelis', link: 'https://open.spotify.com/intl-de/track/aaaaaaaaaaaaaaaaaaaaaa', during: 'SCENE' }])
  })

  test('words that are not saved yet are told clear of the player', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const server = withMusic(await useFakeApi(page))
    await page.goto(`${BASE}/scenes/scene-floor`)
    await page.getByRole('button', { name: 'Play Rain on the tin roof' }).click()
    await expect(player(page)).toBeVisible()
    server.fail('PUT', /scenes/, 503, { times: 100 })
    await page.getByLabel('Where it is').fill('Under the pier')
    const trouble = page.getByRole('alert').filter({ hasText: 'is not saved yet' })
    await expect(trouble).toBeVisible()
    const [told, playing] = [await trouble.boundingBox(), await dock(page).boundingBox()]
    expect((told?.y ?? 0) + (told?.height ?? 0)).toBeLessThanOrEqual(playing?.y ?? 0)
  })

  test('a removed piece comes back where it was', async ({ page }) => {
    const server = withMusic(await useFakeApi(page))
    await page.goto(`${BASE}/scenes/scene-floor`)
    await page.getByRole('button', { name: 'Remove Something under the floor' }).click()
    await expect(page.getByRole('list', { name: 'In the scene' })).not.toContainText('Something under the floor')
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByRole('list', { name: 'In the scene' }).getByRole('listitem').nth(1)).toContainText('Something under the floor')
    await saved(page)
    expect(sceneOf(server).music).toEqual(musicOfAScene)
  })

  test('a piece can be changed', async ({ page }) => {
    const server = withMusic(await useFakeApi(page))
    await page.goto(`${BASE}/scenes/scene-floor`)
    await page.getByRole('button', { name: 'Change Tears in Rain' }).click()
    await expect(dialog(page).getByLabel('Who it is by')).toHaveValue('Vangelis')
    await dialog(page).getByLabel('What it is good for').fill('When the pod opens.')
    await dialog(page).getByRole('button', { name: 'Keep it so' }).click()
    await expect(page.getByText('When the pod opens.')).toBeVisible()
    await saved(page)
    expect(sceneOf(server).music?.[2]).toEqual({ ...musicOfAScene[2], why: 'When the pod opens.' })
  })

  test('ideas are kept or skipped one by one', async ({ page }) => {
    const server = await useFakeApi(page)
    await page.goto(`${BASE}/scenes/scene-floor`)
    await page.getByRole('button', { name: 'Find music' }).click()
    await dialog(page).getByLabel('What should it be like, if you know?').fill('Slow, no singing')
    await dialog(page).getByRole('button', { name: 'Find music' }).click()
    const ideas = dialog(page).getByRole('list', { name: 'Music that could fit' }).getByRole('listitem')
    await expect(ideas).toHaveCount(5)
    expect(server.requests.find(({ path }) => path === '/assistant/music')?.body).toEqual({ sessionId: 'berth-nine', sceneId: 'scene-floor', wish: 'Slow, no singing' })
    await dialog(page).getByRole('button', { name: 'Skip Icarus' }).click()
    await dialog(page).getByRole('button', { name: 'Keep: Blade Runner Blues' }).click()
    await expect(ideas).toHaveCount(3)
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await saved(page)
    expect(sceneOf(server).music).toMatchObject([{ ...musicIdeas['shadowrun-6e']?.[0], link: null }])

    await page.getByRole('button', { name: 'Find music' }).click()
    await expect(ideas, 'what was not decided about is still there').toHaveCount(3)
  })

  test('without a key there are words to go looking with', async ({ page }) => {
    await useFakeApi(page, { keys: {} })
    await page.goto(`${BASE}/scenes/scene-floor`)
    await page.getByRole('button', { name: 'Find music' }).click()
    await expect(dialog(page).getByRole('link', { name: 'Add an AI key' })).toBeVisible()
    await expect(dialog(page).getByLabel('What should it be like, if you know?')).toBeHidden()
    await expect(dialog(page).getByRole('link', { name: /^Find cyberpunk .* on YouTube$/ }).first()).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\/results\?search_query=cyberpunk\+/)
  })
})

test.describe('playing', () => {
  test('the same player goes on from the script into the fight and back', async ({ page }) => {
    const asked = askedElsewhere(page)
    const server = withMusic(await useFakeApi(page))
    await page.goto(BASE)
    await page.getByRole('button', { name: 'Play The long way home' }).click()
    await player(page).evaluate((frame) => { frame.dataset.first = 'yes' })
    const isStillTheSame = async () => {
      await expect(player(page)).toHaveAttribute('data-first', 'yes')
      expect(asked).toHaveLength(1)
    }
    await page.getByRole('link', { name: 'Play', exact: true }).click()
    await page.getByRole('button', { name: 'Start the session' }).click()
    await goToTheScene(page, server)
    await isStillTheSame()
    await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
    await expect(page.getByRole('complementary', { name: 'Who is fighting' })).toBeVisible()
    await isStillTheSame()
    await page.getByRole('link', { name: 'People', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
    await isStillTheSame()
    await page.getByRole('link', { name: 'Script', exact: true }).click()
    await isStillTheSame()

    await dock(page).getByRole('button', { name: 'Stop the music' }).click()
    await expect(dock(page)).toBeHidden()
  })

  test('a place offers its own music, once, and changes nothing by itself', async ({ page }) => {
    const server = withMusic(await useFakeApi(page))
    await page.goto(BASE)
    await page.getByRole('button', { name: 'Play The long way home' }).click()
    await page.getByRole('link', { name: 'Play', exact: true }).click()
    await page.getByRole('button', { name: 'Start the session' }).click()
    await goToTheScene(page, server)
    const offer = page.getByRole('status').filter({ hasText: 'This place has its own music' })
    await expect(offer).toContainText('Rain on the tin roof')
    await expect(player(page)).toHaveAttribute('title', 'The long way home on Spotify')
    await offer.getByRole('button', { name: 'Change to it' }).click()
    await expect(player(page)).toHaveAttribute('src', VIDEO)
    await expect(offer).toBeHidden()

    await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
    const forTheFight = page.getByRole('status').filter({ hasText: 'This fight has its own music' })
    await forTheFight.getByRole('button', { name: 'Not now' }).click()
    await expect(forTheFight).toBeHidden()
    await expect(player(page)).toHaveAttribute('src', VIDEO)
    await page.reload()
    await expect(dock(page), 'nothing starts after a reload').toBeHidden()
    await forTheFight.getByRole('button', { name: 'Play it' }).click()
    await expect(player(page)).toHaveAttribute('title', 'All at once on YouTube')
  })

  test('something else is found and kept while the text of the scene is being changed', async ({ page }) => {
    const server = await useFakeApi(page)
    await startPlaying(page)
    await goToTheScene(page, server)
    await page.getByRole('button', { name: 'Edit the text' }).click()
    await page.getByLabel('Paragraph 1', { exact: true }).fill('It is colder than it was.')
    await atAGlance(page).getByRole('button', { name: 'Find music' }).click()
    await dialog(page).getByRole('button', { name: 'Find music' }).click()
    await expect(dialog(page).getByRole('link', { name: 'Find Resonance Home on Spotify' })).toBeVisible()
    await dialog(page).getByRole('button', { name: 'Keep with this scene: Resonance' }).click()
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await expect(atAGlance(page).getByRole('list', { name: 'For this place' })).toContainText('Resonance')
    await saved(page)
    expect(sceneOf(server).readAloud[0]).toBe('It is colder than it was.')
    expect(sceneOf(server).music).toMatchObject([{ title: 'Resonance' }])
  })

  test('the next piece is one step away, with the keyboard too', async ({ page }) => {
    withMusic(await useFakeApi(page))
    await page.goto(`${BASE}/scenes/scene-floor`)
    const play = page.getByRole('button', { name: 'Play Rain on the tin roof' })
    await play.focus()
    await page.keyboard.press('Enter')
    await dock(page).getByRole('button', { name: 'Next: Something under the floor' }).press('Enter')
    await expect(player(page)).toHaveAttribute('src', 'https://open.spotify.com/embed/track/aaaaaaaaaaaaaaaaaaaaaa')
    await dock(page).getByRole('button', { name: 'Other music' }).press('Enter')
    await page.getByRole('menuitem', { name: 'All at once' }).press('Enter')
    await expect(player(page)).toHaveAttribute('title', 'All at once on YouTube')
    await dock(page).getByRole('button', { name: 'Stop the music' }).press('Enter')
    await expect(play).toBeFocused()
  })
})

test('on a phone held sideways the player stands at the end of the page and leaves the screen to the reading', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  const server = withMusic(await useFakeApi(page))
  await startPlaying(page)
  await goToTheScene(page, server)
  await page.getByRole('button', { name: 'Play it' }).click()
  await expect(player(page)).toBeInViewport({ ratio: 0.9 })
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(dock(page)).not.toBeInViewport()
  await expectNoSidewaysScroll(page)
})

test('a server from before music shows no sign of it', async ({ page }) => {
  const server = await useFakeApi(page, { music: false })
  await page.goto(BASE)
  await expect(page.getByRole('heading', { name: 'About the story' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Music' })).toBeHidden()
  await page.goto(`${BASE}/scenes/scene-floor`)
  await expect(page.getByRole('navigation', { name: 'In this scene' })).not.toContainText('Music')
  await expect(page.getByRole('heading', { name: 'Music' })).toBeHidden()
  await startPlaying(page)
  await goToTheScene(page, server)
  await expect(atAGlance(page)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Music' })).toBeHidden()
})

const boxOf = async (selector: ReturnType<Page['locator']>) => {
  const box = await selector.boundingBox()
  if (!box) throw new Error('Not on screen')
  return box
}
const overlap = (one: Awaited<ReturnType<typeof boxOf>>, other: typeof one) =>
  one.x < other.x + other.width - 1 && other.x < one.x + one.width - 1 && one.y < other.y + other.height - 1 && other.y < one.y + one.height - 1

test.describe('looks', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  const expectAccessible = async (page: Page, screen: string) => {
    const { violations } = await new AxeBuilder({ page }).exclude('iframe').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
    expect.soft(violations.filter(({ impact }) => impact === 'serious' || impact === 'critical').flatMap(({ id, nodes }) => nodes.map(({ target, failureSummary }) => `${id}: ${target.join(' ')} ${failureSummary}`))
      .filter((text) => !/label-content-name-mismatch.*data-(token|item)/.test(text)), screen).toEqual([])
  }

  for (const story of STORIES) {
    for (const { name, width, height } of SIZES) {
      test(`${story.game} on a ${name}`, async ({ page }) => {
        test.setTimeout(60_000)
        const shot = (what: string, full = false) => picture(page, `music-${story.game}-${name}-${what}`, full)
        const check = async (screen: string) => {
          await expectNoSidewaysScroll(page)
          await expectComfortableTargets(page)
          await expectAccessible(page, screen)
        }
        await page.setViewportSize({ width, height })
        const server = withMusic(await useFakeApi(page))

        await page.goto(`/sessions/${story.session}/scenes/${story.scene}`)
        const section = page.locator('#music')
        await section.scrollIntoViewIfNeeded()
        await section.screenshot({ path: `test-results/pictures/music-${story.game}-${name}-section.png`, animations: 'disabled' })
        await page.evaluate(() => { scrollTo(0, 0) })
        await check('scene')
        await section.getByRole('button', { name: 'Find music' }).click()
        await dialog(page).getByRole('button', { name: 'Find music' }).click()
        await expect(dialog(page).getByRole('list', { name: 'Music that could fit' })).toBeVisible()
        await check('finding')
        await shot('finding')
        await page.keyboard.press('Escape')
        await section.getByRole('button', { name: 'Add a piece' }).click()
        await check('adding')
        await shot('adding')
        await page.keyboard.press('Escape')

        await startPlaying(page, story)
        await goToTheScene(page, server, story)
        await check('offer')
        await shot('offer')
        await page.getByRole('button', { name: 'Play it' }).click()
        await expect(player(page)).toBeVisible()
        await check('playing')
        await shot('playing')
        const frame = await boxOf(player(page))
        expect(frame.width).toBeGreaterThanOrEqual(200)
        expect(frame.height).toBeGreaterThanOrEqual(200)
        const read = page.getByRole('button', { name: 'Read, next' })
        await read.evaluate((button) => button.scrollIntoView({ block: 'end' }))
        await expect.poll(async () => overlap(await boxOf(dock(page)), await boxOf(read))).toBe(false)
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        await shot('end')

        await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
        await expect(page.getByRole('complementary', { name: 'Who is fighting' })).toBeVisible()
        await check('fight')
        await shot('fight')
        await page.getByRole('button', { name: 'Change to it' }).click()
        if (width >= 1024) expect(overlap(await boxOf(dock(page)), await boxOf(page.getByRole('complementary', { name: 'Who is fighting' })))).toBe(false)
        await page.getByRole('button', { name: 'Music', exact: true }).click()
        await dialog(page).getByRole('button', { name: 'Play Something under the floor' }).click()
        await expect(dialog(page)).toBeHidden()
        await expect(player(page)).toHaveAttribute('title', 'Something under the floor on Spotify')
        await check('spotify')
        await shot('spotify')
      })
    }
  }
})
