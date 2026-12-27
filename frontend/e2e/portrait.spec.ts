import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectNoSidewaysScroll, picture, SIZES, STORIES, striped } from './helpers'

const INES = '/campaigns/harmon/people/ines'
const SHAPES = [
  { shape: 'three-to-four', width: 600, height: 800 },
  { shape: 'two-to-three', width: 800, height: 1200 },
  { shape: 'square', width: 800, height: 800 },
  { shape: 'phone', width: 900, height: 1600 },
  { shape: 'lying', width: 1200, height: 800 },
]

const pictures = (page: Page) => page.getByRole('main').locator('img[src^="/api/pictures/"]')
const portrait = (page: Page) => pictures(page).last()

const bringIn = async (page: Page, width: number, height: number) => {
  await page.getByLabel('Upload a picture').setInputFiles(await striped(page, width, height))
  await expect(portrait(page)).toHaveCSS('opacity', '1')
}
const shapeOnScreen = (page: Page) => portrait(page).evaluate((image) => {
  const { width, height } = image.getBoundingClientRect()
  return width / height
})

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } })

    for (const { shape, width, height } of SHAPES) {
      test(`a ${shape} portrait fills its frame, whole and without anything beside it`, async ({ page }) => {
        await useFakeApi(page)
        await page.goto(INES)
        await bringIn(page, width, height)
        await expect.poll(() => shapeOnScreen(page)).toBeCloseTo(width / height, 2)
        await expect(pictures(page)).toHaveCount(1)
        await expectNoSidewaysScroll(page)
        await picture(page, `portrait-${shape}-${size}`, false)
      })
    }

    test('an extreme picture stays whole in a frame of a sensible shape', async ({ page }) => {
      await useFakeApi(page)
      await page.goto(INES)
      for (const [shape, width, height, frame] of [['tall', 1000, 4000, 9 / 16], ['wide', 4000, 1000, 16 / 9]] as const) {
        await bringIn(page, width, height)
        await expect.poll(() => shapeOnScreen(page)).toBeCloseTo(frame, 2)
        await expect(portrait(page)).toHaveCSS('object-fit', 'contain')
        await expect(pictures(page)).toHaveCount(2)
        await expectNoSidewaysScroll(page)
        await picture(page, `portrait-extreme-${shape}-${size}`, false)
      }
    })

    for (const { game, campaign, person } of STORIES) {
      test(`a two-to-three portrait in ${game}`, async ({ page }) => {
        await useFakeApi(page)
        await page.goto(`/campaigns/${campaign}/people/${person}`)
        await bringIn(page, 800, 1200)
        await expect.poll(() => shapeOnScreen(page)).toBeCloseTo(2 / 3, 2)
        await picture(page, `portrait-${game}-${size}`, false)
      })
    }

    test('nothing below moves while an upright portrait loads', async ({ page }) => {
      const server = await useFakeApi(page)
      await page.goto(INES)
      await bringIn(page, 800, 1200)
      const settled = await page.getByRole('button', { name: 'Paint again' }).boundingBox()

      let show = () => {}
      const shown = new Promise<void>((resolve) => { show = resolve })
      await page.route('**/api/pictures/*', async (route) => {
        await shown
        await route.fallback()
      })
      expect(server.pictures.size).toBe(1)
      await page.reload()
      await expect(portrait(page)).toHaveCSS('opacity', '0')
      const waiting = await page.getByRole('button', { name: 'Paint again' }).boundingBox()
      expect(waiting?.y).toBeCloseTo(settled?.y ?? 0, 0)
      show()
      await expect(portrait(page)).toHaveCSS('opacity', '1')
    })
  })
}
