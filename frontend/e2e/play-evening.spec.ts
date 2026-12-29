import { expect, test, type Page } from '@playwright/test'
import type { FakeServer } from '../src/test/server'
import { useFakeApi } from './fake'

const SIZES = [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]

const STORIES = [
  {
    game: 'Shadowrun', session: 'berth-nine', first: 'The Wet Match', person: 'Ines Marrow', topic: 'The money', line: 'Half now.',
    secret: 'Ines is his daughter', fightScene: 'The coast road', foe: 'Maren', ending: /./, called: false,
  },
  {
    game: 'Paranoia', session: 'perfect-day', first: 'Briefing room 12', person: 'Penny-O-QLT-4', topic: '', line: '',
    secret: '', fightScene: 'Mood Pumping Station 3', foe: 'Giggles', ending: /./, called: true,
  },
] as const

const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}

const fitsTheScreen = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  const small = await page.locator('main').locator('button, a, input, summary').evaluateAll((targets) => targets
    .filter((target) => target.checkVisibility())
    .map((target) => ({ name: target.getAttribute('aria-label') ?? target.textContent, box: (target.closest('label') ?? target).getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0 && (box.height < 43.5 || box.width < 43.5))
    .map(({ name, box }) => `${name}: ${Math.round(box.width)} x ${Math.round(box.height)}`))
  expect(small).toEqual([])
}

/** The players' screen, talking to the same server as the GM's. */
const openTable = async (page: Page, server: FakeServer, link: string) => {
  const table = await page.context().newPage()
  await table.setViewportSize({ width: 1920, height: 1080 })
  await table.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    if (!pathname.startsWith('/api/')) return route.continue()
    const answer = await server.handle(route.request().method(), pathname.slice('/api'.length))
    await route.fulfill(answer).catch(() => undefined)
  })
  await table.goto(link)
  return table
}

type Story = (typeof STORIES)[number]

const start = async (page: Page, server: FakeServer, story: Story) => {
  const session = [...server.sessions.keys()][story.called ? 1 : 0] ?? ''
  await page.goto(`/sessions/${session}/play`)
  await page.getByRole('button', { name: 'Start the session' }).click()
  await expect(page.getByRole('navigation', { name: 'Scenes' })).toBeVisible()
  return session
}

for (const story of STORIES) {
  for (const viewport of SIZES) {
    test.describe(`${story.game} at ${viewport.width}`, () => {
      test.use({ viewport })
      const name = (part: string) => `${story.game}-${viewport.width}-${part}`

      test('a scene is read, questions are answered and the players go somewhere else', async ({ page }) => {
        const server = await useFakeApi(page)
        await start(page, server, story)
        await shot(page, name('1-opening'))
        await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: story.first }).click()
        await expect(page.getByRole('heading', { level: 1, name: story.first })).toBeVisible()
        await shot(page, name('2-scene'))
        await fitsTheScreen(page)

        const reading = page.getByRole('group', { name: 'Read aloud' }).getByRole('button')
        await expect(reading.nth(0)).toHaveAttribute('aria-current', 'step')
        await page.keyboard.press('Space')
        await expect(reading.nth(1)).toHaveAttribute('aria-current', 'step')
        await page.getByRole('button', { name: 'Read, next' }).click()
        await expect(reading.nth(2)).toHaveAttribute('aria-current', 'step')
        await reading.nth(2).click()
        await expect(reading.nth(2)).toContainText('already read')

        await page.getByRole('button', { name: 'Buy me time' }).click()
        const moment = page.getByRole('article', { name: 'While you think' })
        await expect(moment).toBeInViewport()
        await shot(page, name('3-moment'))
        await moment.getByRole('button', { name: 'It happened' }).click()
        await expect(moment).toContainText('It happened.')
        const evening = [...server.evenings.values()][0]
        expect(evening?.cues[0]?.prompt).toBe('')
        expect(evening?.log).toEqual([evening?.cues[0]?.read])

        await page.getByLabel('What happened, or your question').last().fill('They call the police')
        await page.getByRole('button', { name: 'Help me' }).click()
        const words = page.getByRole('article', { name: 'They call the police' })
        await expect(words.getByRole('button', { name: 'It happened' })).toBeEnabled()
        await shot(page, name('4-words'))
        await words.getByRole('button', { name: 'It happened' }).click()
        await expect(words).toContainText('It happened.')

        await page.getByRole('button', { name: new RegExp(story.person) }).filter({ visible: true }).first().click()
        const drawer = page.getByRole('dialog', { name: story.person })
        await expect(drawer).toContainText('Never says:')
        await shot(page, name('5-person'))
        await drawer.locator('summary').first().click()
        await drawer.getByLabel('They ask something else', { exact: true }).last().fill('Do you like rain?')
        await drawer.getByRole('button', { name: 'Answer' }).click()
        await expect(drawer.getByRole('heading', { name: 'Do you like rain?' })).toBeVisible()
        await shot(page, name('6-reply'))
        await drawer.getByRole('button', { name: 'They said it' }).click()
        await drawer.getByRole('heading', { name: 'Sheet' }).scrollIntoViewIfNeeded()
        await shot(page, name('7-sheet'))
        await fitsTheScreen(page)
        await drawer.getByRole('button', { name: 'Close' }).click()

        const secret = page.getByRole('button', { name: /comes? out here/ }).first()
        await secret.click()
        await expect(page.locator('button[aria-pressed="true"]').first()).toBeVisible()

        await page.getByRole('button', { name: 'Somewhere else...' }).click()
        await shot(page, name('8-elsewhere'))
        await page.getByLabel('Place', { exact: true }).fill('Somewhere quiet')
        await page.getByRole('button', { name: 'Take them there' }).click()
        await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(story.first)
        await shot(page, name('9-new-place'))

      })

      test('a fight goes from its first blow to its end, and the table follows', async ({ page }) => {
        const server = await useFakeApi(page)
        await start(page, server, story)
        await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: story.fightScene }).click()
        await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
        const foe = page.locator('[data-token]').and(page.getByRole('button', { name: new RegExp(`^${story.foe},`) }))
        await expect(foe).toBeVisible()
        await shot(page, name('10-fight'))
        await fitsTheScreen(page)

        const before = await foe.getAttribute('aria-label')
        await foe.scrollIntoViewIfNeeded()
        const box = await foe.locator('.map-token-body').boundingBox()
        if (!box) throw new Error('The token is not on screen')
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        await page.mouse.down()
        await page.mouse.move(box.x - box.width, box.y + box.height * 2.4, { steps: 5 })
        await expect(page.locator('.map-distance')).toContainText(' m')
        await shot(page, name('11-drag'))
        await page.mouse.up()
        await expect(foe).not.toHaveAttribute('aria-label', before ?? '')

        const selected = page.getByRole('region', { name: story.foe, exact: true })
        const track = selected.getByRole('group').first()
        await track.getByRole('button', { name: /2/ }).first().click()
        await expect(foe).toHaveAttribute('aria-label', /, hurt/)
        await shot(page, name('12-hurt'))
        await expect(page.getByRole('region', { name: 'Turns' }).locator('[aria-current]')).toHaveCount(0)
        if (story.called) await page.getByRole('button', { name: 'Go now, Chuckles' }).click()
        else await page.getByRole('button', { name: 'First turn' }).click()

        const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Show the table' }).click()])
        await popup.waitForURL(/\/table\//)
        const link = popup.url()
        await popup.close()
        await expect(page.getByText(/the app runs on this computer only/)).toBeVisible()
        await shot(page, name('13-link'))
        await page.getByRole('button', { name: 'Good' }).click()
        const table = await openTable(page, server, link)
        await expect(table.getByText('Round 1')).toBeVisible()
        await expect(table.locator(`[aria-label^="${story.foe},"]`)).toBeVisible()
        await shot(table, name('14-table'))
        const victim = story.called ? 'Kevin' : 'Joss'
        await page.getByRole('region', { name: 'Turns' }).getByRole('button', { name: new RegExp(`^${victim}`) }).click()
        await page.getByRole('button', { name: 'Hide', exact: true }).click()
        await expect(table.locator(`[aria-label^="${victim},"]`)).toHaveCount(0)

        await page.locator('summary').filter({ visible: true }).last().click()
        await page.getByRole('button', { name: 'It ends like this' }).filter({ visible: true }).last().click()
        await shot(page, name('15-ending'))
        await page.getByRole('button', { name: 'End the fight' }).click()
        await expect(page.getByRole('heading', { level: 1, name: story.fightScene })).toBeVisible()
        await expect(table.getByText('The fight is over.')).toBeVisible()
        await shot(table, name('16-closed'))
        await table.close()
      })

      test('what happened moves the world, and the next session is prepared', async ({ page }) => {
        const server = await useFakeApi(page)
        const session = await start(page, server, story)
        await page.goto(`/sessions/${session}/afterwards`)
        await page.getByLabel('What else happened').fill('They promised a garden.')
        await page.getByRole('button', { name: 'Move the world' }).click()
        await expect(page.getByRole('button', { name: 'Make it true' }).first()).toBeVisible()
        await expect(page.getByText('They promised a garden.')).toBeVisible()
        await page.getByRole('button', { name: 'Make it true' }).first().click()
        await expect(page.getByRole('button', { name: 'Take it back' })).toBeVisible()
        await shot(page, name('17-after'))
        await fitsTheScreen(page)
        await page.getByRole('button', { name: 'Prepare session 2' }).click()
        await expect(page.getByRole('button', { name: /Keep it/ })).toBeVisible()
        await shot(page, name('18-next'))
        await fitsTheScreen(page)
        const kept = server.sessions.size
        await page.getByRole('button', { name: /Keep it/ }).click()
        await expect(page).not.toHaveURL(/afterwards/)
        expect(server.sessions.size).toBe(kept + 1)
      })
    })
  }
}
