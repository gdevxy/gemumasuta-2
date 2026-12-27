import { expect, test } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES } from './helpers'

const WIDE_SIGNS = [
  { kind: 'three', name: 'Watch man 12', signs: 'W12' },
  { kind: 'two', name: 'Maud Wong', signs: 'MW' },
]

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport })

    test.beforeEach(({ page }) => {
      page.on('pageerror', (error) => {
        throw error
      })
    })

    test('sign in and library', async ({ page }) => {
      await useFakeApi(page, { signedIn: false })
      await page.goto('/')
      await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `signin-${size}`)
      await page.getByRole('button', { name: 'Go on without an account' }).click()
      await expect(page.getByRole('link', { name: 'The Harmon Files' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Berth Nine' })).toBeVisible()
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `library-${size}`)
    })

    for (const story of STORIES) {
      test(`script, scene and people in ${story.game}`, async ({ page }) => {
        await useFakeApi(page)
        const screens = [
          { name: 'script', path: `/sessions/${story.session}` },
          { name: 'scene', path: `/sessions/${story.session}/scenes/${story.scene}` },
          { name: 'people', path: `/campaigns/${story.campaign}/people` },
          { name: 'person', path: `/campaigns/${story.campaign}/people/${story.person}` },
        ]
        for (const { name, path } of screens) {
          await page.goto(path)
          await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeAttached()
          await expectNoSidewaysScroll(page)
          await expectComfortableTargets(page)
          await picture(page, `${name}-${story.game}-${size}`)
        }
      })
    }

    for (const story of STORIES) for (const { signs: written, kind, name } of WIDE_SIGNS) {
      test(`${kind} signs fit a portrait in ${story.game}`, async ({ page }) => {
        const server = await useFakeApi(page)
        const person = server.worlds.get(story.campaign)?.people.find(({ id }) => id === story.person)
        if (!person) throw new Error('Nobody to rename')
        person.name = name
        for (const path of [`/sessions/${story.session}`, `/campaigns/${story.campaign}/people/${story.person}`]) {
          await page.goto(path)
          const signs = page.getByText(written, { exact: true })
          await expect(signs.first()).toBeAttached()
          await page.evaluate(() => document.fonts.ready)
          const cutOff = await signs.evaluateAll((all) => all.filter((sign) => {
            const text = document.createRange()
            text.selectNodeContents(sign)
            return text.getBoundingClientRect().width > (sign.closest('svg') ?? sign).getBoundingClientRect().width * 0.92
          }).length)
          expect(cutOff, `cut off on ${path}`).toBe(0)
          await picture(page, `${kind}-signs-${path.includes('people') ? 'person' : 'script'}-${story.game}-${size}`)
        }
      })
    }
  })
}
