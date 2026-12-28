import { expect, test, type Page } from '@playwright/test'
import type { FakeServer } from '../src/test/server'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES } from './helpers'

const LATER = [{ id: 'second', title: 'The night the harbour froze and nobody came to work' }, { id: 'third', title: 'Low tide' }]

const goOnTelling = (server: FakeServer, session: string) => LATER.forEach(({ id, title }, index) => {
  const first = server.sessions.get(session)
  if (first) server.sessions.set(id, { ...structuredClone(first), id, title, number: index + 2 })
})
const list = (page: Page) => page.getByRole('main').getByRole('list').filter({ has: page.getByText('You are here') })
const switcher = (page: Page) => page.getByRole('banner').getByRole('button', { name: /Change session$/ })

for (const { name: size, ...viewport } of SIZES) {
  for (const { game, session, campaign, title } of STORIES) {
    test(`the open session stands out in ${game} on a ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      const server = await useFakeApi(page)
      goOnTelling(server, session)
      await page.goto('/sessions/second')
      const open = list(page).locator('[aria-current="page"]')
      await expect(open).toHaveCount(1)
      await expect(open).toContainText('The night the harbour froze')
      await expect(open).toContainText('You are here')
      await expect(switcher(page)).toContainText(title)
      expect((await switcher(page).boundingBox())?.width, 'room for the title').toBeGreaterThan(110)
      await expect(switcher(page)).toContainText('The night the harbour froze')
      const bar = await page.getByRole('banner').boundingBox()
      expect(bar?.height).toBeLessThanOrEqual(size === 'phone' ? 114 : 76)
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await list(page).scrollIntoViewIfNeeded()
      await picture(page, `sessions-${game}-${size}`, false)
      await page.evaluate(() => { window.scrollTo(0, 0) })
      await switcher(page).click()
      await expect(page.getByRole('menuitem')).toHaveCount(3)
      await picture(page, `session-menu-${game}-${size}`, false)
      await page.getByRole('menuitem', { name: /Low tide/ }).click()
      await expect(page).toHaveURL(/\/sessions\/third$/)
      await page.goto(`/campaigns/${campaign}/people`)
      await expect(switcher(page)).toContainText('Low tide')
    })
  }
}

test('another session opens from anywhere in its row', async ({ page }) => {
  const server = await useFakeApi(page)
  goOnTelling(server, 'berth-nine')
  await page.goto('/sessions/second')
  const row = list(page).getByRole('link', { name: /Low tide/ })
  const box = await row.boundingBox()
  await row.click({ position: { x: (box?.width ?? 0) - 8, y: 8 } })
  await expect(page).toHaveURL(/\/sessions\/third$/)
})

for (const kind of ['play', 'afterwards']) {
  test(`changing the session stays on ${kind}`, async ({ page }) => {
    const server = await useFakeApi(page)
    goOnTelling(server, 'berth-nine')
    await page.goto(`/sessions/second/${kind}`)
    await switcher(page).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: /Low tide/ }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/sessions/third/${kind}$`))
    await expect(switcher(page)).toContainText('Low tide')
  })
}

test('the people of a story lead back to the session that was open', async ({ page }) => {
  const server = await useFakeApi(page)
  goOnTelling(server, 'berth-nine')
  await page.goto('/sessions/second')
  await page.getByRole('link', { name: 'People', exact: true }).click()
  await expect(page).toHaveURL(/\/people$/)
  await expect(switcher(page)).toContainText('The night the harbour froze')
  await page.getByRole('link', { name: 'Script', exact: true }).click()
  await expect(page).toHaveURL(/\/sessions\/second$/)
})

test('a story with one session has nothing to choose from', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/sessions/berth-nine')
  await expect(page.getByRole('banner').getByRole('link', { name: 'The Harmon Files' })).toBeVisible()
  await expect(switcher(page)).toHaveCount(0)
})

for (const { game, session, scene } of STORIES) {
  test(`the story keeps its name in the bar while words are saved in ${game}`, async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    const server = await useFakeApi(page)
    goOnTelling(server, session)
    await page.goto(`/sessions/${session}/scenes/${scene}`)
    server.fail('PUT', /scenes/, 503, { times: 100 })
    await page.getByLabel('Where it is').fill('Somewhere else')
    await expect(page.getByRole('status').filter({ hasText: 'Saving' })).toBeVisible()
    expect((await switcher(page).boundingBox())?.width, 'room for the title').toBeGreaterThan(110)
  })
}
