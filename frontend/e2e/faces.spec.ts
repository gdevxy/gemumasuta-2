import { existsSync, readdirSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { choose, openScene, startFight, startHedgeFight, useHedgeStory } from './hedges'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'
import { differenceInShape, outlinesOf } from './shapes'

/**
 * What every face has to keep, whichever parts it draws itself. A new face needs no line here: its folder is found, and it wears a story that is made up.
 * The two made-up faces show that own parts can pass, and that a face whose parts never arrive looks as usual.
 */
const foldersIn = (path: string) => readdirSync(path, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => ({ face: name, own: existsSync(`${path}/${name}/signature`) }))
const EVERY_FACE = [...foldersIn('src/faces'), ...foldersIn('e2e/faces')]
const OWN_PARTS = /\/assets\/signature[^/]*\.js$/
const SCENE = 'The middle of the maze'
const FIRST_WORDS = 'The hedge is taller than yesterday.'

/** Pixels of lines that only one of two marks has, in three boxes. */
const CLEARLY = 100

const title = (page: Page) => page.getByRole('heading', { level: 1, name: SCENE, exact: true })
const veilOf = (page: Page) => page.locator('.grade + *')
const group = (person: Locator, name: string) => person.getByRole('group', { name, exact: true })
const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox()
  if (!box) throw new Error('It is not on the screen')
  return box
}

/** Own parts wait until they are called. */
async function holdOwnParts(page: Page) {
  let letGo = () => {}
  const called = new Promise<void>((resolve) => { letGo = resolve })
  await page.route(OWN_PARTS, async (route) => {
    await called
    await route.continue()
  })
  return async () => {
    const arrived = page.waitForResponse(OWN_PARTS)
    letGo()
    await (await arrived).finished()
    await page.evaluate(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)) }))
  }
}

/** The check takes the rim of a token for what is behind its letters. The test of portraits measures those. */
async function expectAccessible(page: Page, part: string) {
  const { violations } = await new AxeBuilder({ page }).include(part).exclude('.map-face').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  expect(violations.flatMap(({ id, nodes }) => nodes.map(({ target, failureSummary }) => `${id}: ${target.join(' ')} ${failureSummary}`))).toEqual([])
}

const MOMENT = 50

/** With less motion, whatever changes shows its end at once. */
const expectStill = async (locator: Locator) =>
  expect(await locator.evaluate((element, moment) => element.getAnimations({ subtree: true })
    .filter(({ effect }) => Number(effect?.getComputedTiming().endTime ?? 0) > moment).length, MOMENT)).toBe(0)

/** How well letters in the colour of the text stand out from what is behind them, without the letters themselves. */
async function contrastBehind(page: Page, text: Locator) {
  const colour = await text.evaluate((element) => getComputedStyle(element)[element instanceof SVGElement ? 'fill' : 'color'])
  const hidden = await page.addStyleTag({ content: 'main * { color: transparent !important } main text { fill: transparent !important }' })
  const shot = (await text.screenshot({ animations: 'disabled' })).toString('base64')
  await hidden.evaluate((element) => { element.parentNode?.removeChild(element) })
  return page.evaluate(async ([png, ink]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob())
    const canvas = new OffscreenCanvas(image.width, image.height + 1)
    const brush = canvas.getContext('2d')
    if (!brush) throw new Error('Nothing to measure with')
    brush.drawImage(image, 0, 0)
    brush.fillStyle = ink ?? ''
    brush.fillRect(0, image.height, 1, 1)
    const light = (data: Uint8ClampedArray, at: number) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, channel) => {
      const value = (data[at + channel] ?? 0) / 255
      return sum + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    }, 0)
    const { data } = brush.getImageData(0, 0, image.width, image.height)
    const behind = Array.from({ length: data.length / 4 }, (_, pixel) => light(data, pixel * 4)).sort((one, other) => one - other)
    const middle = behind[Math.floor(behind.length / 2)] ?? 0
    const letters = light(brush.getImageData(0, image.height, 1, 1).data, 0)
    return (Math.max(middle, letters) + 0.05) / (Math.min(middle, letters) + 0.05)
  }, [shot, colour] as const)
}

/** How much the three marks differ in shape, on a track of three boxes that are all empty, all of the lighter kind and all of the graver one. */
async function shapesOfMarks(page: Page) {
  const nerve = group(await choose(page, 'Ivy Thorne'), 'Nerve')
  const track = nerve.locator('[aria-live]')
  const amount = nerve.getByRole('textbox', { name: 'How much' })
  await page.waitForLoadState('networkidle')
  const empty = await outlinesOf(track)
  await amount.fill('6')
  await nerve.getByRole('button', { name: /^Bruises/ }).click()
  await expect(track).toContainText(/0 Wounds\s*3 Bruises/)
  const lighter = await outlinesOf(track)
  await amount.fill('3')
  await nerve.getByRole('button', { name: /^Wounds/ }).click()
  await expect(track).toContainText(/3 Wounds\s*0 Bruises/)
  const graver = await outlinesOf(track)
  return { emptyOrLighter: differenceInShape(empty, lighter), emptyOrGraver: differenceInShape(empty, graver), lighterOrGraver: differenceInShape(lighter, graver) }
}

/** The brightest picture somebody could bring. */
const white = (page: Page) => page.evaluate(async () => {
  const canvas = new OffscreenCanvas(1600, 900)
  const brush = canvas.getContext('2d')
  if (brush) {
    brush.fillStyle = '#fff'
    brush.fillRect(0, 0, 1600, 900)
  }
  return [...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg' })).arrayBuffer())]
})

for (const { face, own } of EVERY_FACE) {
  test.describe(face, () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } })

    for (const { name: size, ...viewport } of SIZES) {
      test.describe(size, () => {
        test.use({ viewport })

        test('the boxes for damage keep their words, their buttons and their order', async ({ page }) => {
          await useHedgeStory(page, face)
          await startHedgeFight(page)
          const moss = await choose(page, 'Old Moss')
          await page.waitForLoadState('networkidle')
          const skin = group(moss, 'Skin')
          const below = skin.getByRole('textbox', { name: 'How much' })
          await expect(skin).toContainText('8 of 8 empty')
          await expect(skin).toContainText(/0 Wounds\s*0 Bruises/)
          const distance = async () => (await boxOf(below)).y - (await boxOf(skin)).y
          const before = await distance()
          await below.fill('5')
          await skin.getByRole('button', { name: /^Bruises/ }).click()
          await skin.getByRole('button', { name: /^Wounds/ }).click()
          await expect(skin).toContainText(/1 Wounds\s*3 Bruises/)
          expect(Math.abs(await distance() - before), 'the buttons stay under the finger').toBeLessThan(1)
          await expectStill(skin)

          const hat = group(moss, 'Hat')
          const steps = hat.getByRole('button', { name: /^Hat/ })
          await expect(steps).toHaveCount(3)
          for (const [index, name] of ['Hat 1, Dusty', 'Hat 2, Dented', 'Hat 3, Gone'].entries()) {
            await expect(steps.nth(index)).toHaveAccessibleName(name)
            await expect(steps.nth(index)).toHaveAttribute('aria-pressed', 'false')
          }
          await steps.nth(0).focus()
          await page.keyboard.press('Tab')
          await expect(steps.nth(1)).toBeFocused()
          await page.keyboard.press('Enter')
          await expect(steps.nth(1)).toHaveAttribute('aria-pressed', 'true')
          await expect(steps.nth(0)).toHaveAttribute('aria-pressed', 'true')
          await expect(steps.nth(2)).toHaveAttribute('aria-pressed', 'false')
          await expect(steps.nth(1)).toBeFocused()

          await expectComfortableTargets(page)
          await expectNoSidewaysScroll(page)
          await expectAccessible(page, 'section[aria-label="Old Moss"]')
          await picture(page, `face-${face}-fight-${size}`, false)
        })

        test('the title of a scene is its only heading of that level, and says the same', async ({ page }) => {
          await useHedgeStory(page, face)
          await openScene(page, SCENE)
          await page.waitForLoadState('networkidle')
          await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
          await expect(title(page)).toBeVisible()
          const opening = page.locator('header.play-title')
          await expect(opening).toHaveText(new RegExp(`^${SCENE}\\s*Behind the old greenhouse\\. About half a minute to read$`))
          await expect(opening.locator('a, button, input, [tabindex]')).toHaveCount(0)
          await expectStill(opening)
          await expectNoSidewaysScroll(page)
          await expectAccessible(page, 'header.play-title')
          await picture(page, `face-${face}-scene-${size}`, false)
        })

        test('nothing moves when own parts arrive late', async ({ page }) => {
          test.skip(!own, 'It has none')
          await useHedgeStory(page, face)
          const letThemIn = await holdOwnParts(page)
          await openScene(page, SCENE)
          const words = page.getByText(FIRST_WORDS)
          const before = await boxOf(words)
          await letThemIn()
          const after = await boxOf(words)
          expect(Math.abs(after.y - before.y)).toBeLessThan(1)
          expect(Math.abs(after.height - before.height)).toBeLessThan(1)
        })
      })
    }

    test('boxes can be used while own parts are on their way, and keep what was typed when they arrive', async ({ page }) => {
      test.skip(!own, 'It has none')
      await useHedgeStory(page, face)
      const letThemIn = await holdOwnParts(page)
      await startHedgeFight(page)
      const skin = group(await choose(page, 'Old Moss'), 'Skin')
      const amount = skin.getByRole('textbox', { name: 'How much' })
      await skin.getByRole('button', { name: /^Bruises/ }).click()
      await amount.fill('7')
      const before = (await boxOf(amount)).y - (await boxOf(skin)).y
      await letThemIn()
      await expect(skin).toContainText(/0 Wounds\s*1 Bruises/)
      await expect(amount).toHaveValue('7')
      await expect(amount).toBeFocused()
      expect(Math.abs((await boxOf(amount)).y - (await boxOf(skin)).y - before)).toBeLessThan(1)
    })

    test('empty boxes and the two kinds of damage differ in shape, also without colours', async ({ page }) => {
      await useHedgeStory(page, face)
      await startHedgeFight(page)
      for (const difference of Object.values(await shapesOfMarks(page))) expect(difference).toBeGreaterThan(CLEARLY)
    })

    test('whoever stands on a box stays there when own parts arrive', async ({ page }) => {
      test.skip(!own, 'It has none')
      await useHedgeStory(page, face)
      const letThemIn = await holdOwnParts(page)
      await startHedgeFight(page)
      const boxes = group(await choose(page, 'Old Moss'), 'Hat').getByRole('button', { name: /^Hat/ })
      await boxes.nth(1).focus()
      await letThemIn()
      await expect(boxes.nth(1)).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(boxes.nth(1)).toHaveAttribute('aria-pressed', 'true')
    })

    test('a portrait without a picture fills its frame, and still tells people apart', async ({ page }) => {
      await useHedgeStory(page, face)
      await openScene(page, SCENE)
      await page.waitForLoadState('networkidle')
      const here = page.getByRole('complementary', { name: 'At a glance' }).getByRole('button', { name: /^Ivy Thorne/ })
      const frame = here.locator('[aria-hidden="true"]').first()
      await expect(frame).toHaveText('IT')
      await expect(frame.locator('a, button, input, [tabindex]')).toHaveCount(0)
      const fits = () => frame.evaluate((element) => {
        const outer = element.getBoundingClientRect()
        const inner = element.firstElementChild?.getBoundingClientRect()
        return inner !== undefined && Math.abs(inner.width - outer.width) < 1 && Math.abs(inner.height - outer.height) < 1
      })
      expect(await fits()).toBe(true)
      expect(await contrastBehind(page, frame.getByText('IT', { exact: true }))).toBeGreaterThanOrEqual(3)
      await expectStill(frame)
      await here.click()
      await expect(page.getByRole('dialog', { name: 'Ivy Thorne' })).toBeVisible()
      await expectNoSidewaysScroll(page)
    })

    for (const { name: size, ...viewport } of SIZES) {
      test(`words stay readable on the brightest picture, on a ${size}`, async ({ page }) => {
        await page.setViewportSize(viewport)
        const { server, session } = await useHedgeStory(page, face)
        server.pictures.set('white', new Uint8Array(await white(page)))
        for (const scene of session.scenes) scene.pictureId = 'white'
        const measure = async () => ({ large: await contrastBehind(page, title(page)), small: await contrastBehind(page, page.locator('header.play-title p')) })

        await page.route(OWN_PARTS, (route) => route.abort())
        await openScene(page, SCENE)
        const usual = await measure()
        await page.unroute(OWN_PARTS)
        await page.reload()
        await page.waitForLoadState('networkidle')
        await expect(title(page)).toBeVisible()
        const now = await measure()
        expect(now.large).toBeGreaterThanOrEqual(Math.min(3, usual.large))
        expect(now.small).toBeGreaterThanOrEqual(Math.min(4.5, usual.small))

        const veil = veilOf(page)
        if (await veil.count() > 0) {
          await expect(veil).toHaveText('')
          expect(await veil.evaluate((element) => element.closest('[aria-hidden="true"]') !== null)).toBe(true)
          await expectStill(veil)
        }
      })
    }
  })
}

for (const { name, style, wrong } of [
  { name: 'the same shape in two colours', style: '.hedge-leaf path { d: path("M4 4L20 20"); stroke: #ff4030 } .hedge-leaf[data-mark="LIGHTER"] path { stroke: #ffe14d } .hedge-leaf[data-mark="EMPTY"] path { d: none }', wrong: ['lighterOrGraver'] },
  { name: 'boxes that always look empty', style: '.hedge-row .hedge-leaf path { d: none }', wrong: ['emptyOrLighter', 'emptyOrGraver', 'lighterOrGraver'] },
] as const) {
  test(`${name} would be noticed`, async ({ page }) => {
    await useHedgeStory(page)
    await startHedgeFight(page)
    await page.addStyleTag({ content: style })
    const shapes = await shapesOfMarks(page)
    for (const pair of wrong) expect(shapes[pair]).toBeLessThan(CLEARLY)
  })
}

test.describe('own parts', () => {
  test('are asked for when a story of their game is opened, and not before', async ({ page }) => {
    const asked: string[] = []
    page.on('request', (request) => { if (OWN_PARTS.test(request.url())) asked.push(request.url()) })
    await useHedgeStory(page)
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'The North Beds' })).toBeVisible()
    await page.goto('/new')
    await page.getByRole('main').getByRole('button', { name: 'Hedge Duels' }).click()
    await expect(page.getByLabel('What is it about?')).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(asked).toEqual([])
    await openScene(page, SCENE)
    await expect(page.locator('.hedge-title')).toBeVisible()
    expect(asked).not.toEqual([])
    await expect(page.locator('.hedge-veil')).toBeAttached()
    await expect(page.locator('.hedge-card').first()).toBeAttached()
    await startFight(page)
    await choose(page, 'Old Moss')
    await expect(page.locator('.hedge-track')).toHaveCount(3)
  })

  test('that cannot be loaded leave the usual ones, without loading the page again', async ({ page }) => {
    await useHedgeStory(page)
    await page.route(OWN_PARTS, (route) => route.abort())
    let loads = 0
    page.on('load', () => { loads += 1 })
    await openScene(page, SCENE)
    await expect(page.getByText(FIRST_WORDS)).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expect(page.locator('[class*=hedge-]')).toHaveCount(0)
    expect(loads).toBe(1)
  })

  test('that are on their way do not hide that a file of the usual app is gone', async ({ page }) => {
    await useHedgeStory(page)
    await holdOwnParts(page)
    await openScene(page, SCENE)
    let gone = 0
    await page.route(/\/assets\/battle-[^/]*\.js$/, (route) => {
      gone += 1
      return gone === 1 ? route.abort() : route.continue()
    })
    const loadedAgain = page.waitForEvent('load')
    await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
    await loadedAgain
    await expect(page.getByRole('heading', { name: 'Round 1' })).toBeVisible()
    expect(gone).toBeGreaterThan(1)
  })

  test('that nobody finds leave the usual ones', async ({ page }) => {
    await useHedgeStory(page, 'thistles')
    await startHedgeFight(page)
    const skin = group(await choose(page, 'Old Moss'), 'Skin')
    await skin.getByRole('button', { name: /^Wounds/ }).click()
    await expect(skin).toContainText(/1 Wounds\s*0 Bruises/)
    await expect(page.locator('[class*=hedge-]')).toHaveCount(0)
  })
})

test('a face may say who goes first, and prefer an hour', async ({ page }) => {
  await useHedgeStory(page)
  await openScene(page, 'The gate')
  await expect(page.locator('img[src*="/scenes/street/evening-"]').first()).toBeAttached()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: SCENE }).click()
  await startFight(page)
  await expect(page.getByRole('region', { name: 'Turns' })).toContainText('Whoever holds the shears goes first.')
})
