import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'
import { choose, startFight } from './hedges'

const GAME = 'Vampire: The Masquerade, 5th Edition'
const SESSION = '/sessions/visitors-book-1'
const FIGHT_SCENE = 'Room for a second name'

const useEvening = (page: Page) => useFakeApi(page, { showsHidden: true })

async function openEvening(page: Page, scene: string) {
  await page.goto(`${SESSION}/play`)
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: scene }).click()
  await expect(page.getByRole('heading', { level: 1, name: scene })).toBeVisible()
}

/** The initials in a token stand for the name, which is written below it. */
const isInitials = (rule: string, target: string) => rule === 'label-content-name-mismatch' && /data-(token|item)/.test(target)

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.flatMap(({ id, nodes }) => nodes.filter(({ target }) => !isInitials(id, target.join(' '))).map(({ target, failureSummary }) => `${id}: ${target.join(' ')} ${failureSummary}`))).toEqual([])
}

test('somebody chooses the game and gives it one idea', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await useEvening(page)
  await page.goto('/new')
  await page.getByRole('button', { name: GAME }).click()
  await expect(page.getByRole('button', { name: 'The oldest guest has asked what a telephone is for' })).toBeVisible()
  await expectAccessible(page)
})

for (const { name: size, ...viewport } of SIZES) {
  test.describe(`on a ${size}`, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } })

    for (const [what, path] of [
      ['script', SESSION], ['scene', `${SESSION}/scenes/visitors-book-scene-1`],
      ['people', '/campaigns/visitors-book/people'], ['person', '/campaigns/visitors-book/people/constance'],
    ] as const) {
      test(`the ${what} can be prepared`, async ({ page }) => {
        await useEvening(page)
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await page.waitForLoadState('networkidle')
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await expectAccessible(page)
        await picture(page, `vampire-${what}-${size}`)
      })
    }

    test('an evening is read out and fought', async ({ page }) => {
      await useEvening(page)
      await openEvening(page, 'After closing')
      const letter = page.getByRole('group', { name: 'Read aloud' })
      await expect(letter.locator('[aria-current="step"]')).toContainText('The gallery closes at six')
      await page.getByRole('button', { name: /^Read, next/ }).click()
      await expect(letter.locator('[aria-current="step"]')).toContainText('The windows go up into the dark')
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await expectAccessible(page)
      await picture(page, `vampire-evening-${size}`, false)

      await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: FIGHT_SCENE }).click()
      await startFight(page)
      await expect(page.getByText('Those already fighting hand to hand go first', { exact: false })).toBeVisible()
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await expectAccessible(page)
      await picture(page, `vampire-fight-${size}`, false)
    })
  })
}

test('the light on the letter moves to the words that come next', async ({ page }) => {
  await useEvening(page)
  await openEvening(page, 'After closing')
  const letter = page.getByRole('group', { name: 'Read aloud' })
  const lit = () => letter.evaluate((element) => {
    const { top, height } = getComputedStyle(element, '::before')
    const paragraph = element.querySelector('[aria-current="step"]') as HTMLElement
    return Math.abs(parseFloat(top) + parseFloat(height) / 2 - (paragraph.offsetTop + paragraph.offsetHeight / 2))
  })
  await expect.poll(lit).toBeLessThan(6)
  await page.keyboard.press('Space')
  await expect.poll(lit).toBeLessThan(6)
})

test('somebody becomes impaired, spends what is left of their will, and goes out', async ({ page }) => {
  const server = await useEvening(page)
  await openEvening(page, FIGHT_SCENE)
  await startFight(page)
  const gannet = await choose(page, 'Gannet')
  const inTurns = page.getByRole('region', { name: 'Turns' }).getByRole('button', { name: /^Gannet/ })
  const health = gannet.getByRole('group', { name: 'Health', exact: true })
  const willpower = gannet.getByRole('group', { name: 'Willpower', exact: true })
  const boxes = Number(/of (\d+) empty/.exec(await health.innerText())?.[1])
  const strike = async (kind: string, howMuch: number) => {
    await health.getByRole('textbox', { name: 'How much' }).fill(String(howMuch))
    await health.getByRole('button', { name: new RegExp(`^${kind}`) }).click()
  }

  await willpower.getByRole('button', { name: /^Spend 1 Willpower/ }).click()
  await expect(willpower.getByRole('listitem')).toHaveText(['0 Aggravated', '1 Superficial'])
  await expect(inTurns).toContainText('Unhurt')

  await strike('Superficial', boxes * 2)
  await expect(health.getByRole('listitem')).toHaveText(['0 Aggravated', `${boxes} Superficial`])
  await expect(inTurns).toContainText('impaired', { ignoreCase: true })

  await strike('Aggravated', boxes)
  await expect(health.getByRole('listitem')).toHaveText([`${boxes} Aggravated`, '0 Superficial'])
  await expect(inTurns).toContainText('Out')

  const battle = [...server.battles.values()][0]
  await page.goto(`/table/${battle?.tableCode}`)
  await expect(page.getByText('Get ready')).toBeVisible()
  await expect(page.getByText('Aggravated')).toHaveCount(0)
  await picture(page, 'vampire-table', false)
})

test('a scratch becomes a stain in less than a second', async ({ page }) => {
  await useEvening(page)
  await openEvening(page, FIGHT_SCENE)
  await startFight(page)
  const health = (await choose(page, 'Gannet')).getByRole('group', { name: 'Health', exact: true })
  await health.getByRole('button', { name: /^Superficial/ }).click()
  await expect(health.locator('[data-mark="LIGHTER"]').first()).toBeVisible()
  await health.getByRole('button', { name: /^Aggravated/ }).click()
  const longest = await health.locator('.blood-seeping').first().evaluate((element) => Math.max(...getComputedStyle(element).transitionDuration.split(',').map(parseFloat)))
  expect(longest).toBeGreaterThan(0.2)
  expect(longest).toBeLessThan(1)
})

test('nobody hears of the game from a server that keeps it hidden', async ({ page }) => {
  await useFakeApi(page)
  for (const path of ['/', '/new', '/profile', '/books', '/credits', '/?game=vampire-5e']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('body')).not.toContainText(/vampire|masquerade/i)
    await expect(page.locator('[data-game="vampire-5e"]')).toHaveCount(0)
    await expect(page.locator('img[src*="/salon/"], img[src*="/crypt/"], img[src*="/club/"], img[src*="/cemetery/"], img[src*="/flat/"]')).toHaveCount(0)
  }
})
