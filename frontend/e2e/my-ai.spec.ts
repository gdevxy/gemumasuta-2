import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import type { Connection } from '../src/api/contract'
import type { FakeServer } from '../src/test/server'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES } from './helpers'

const BOTH = { GEMINI: '4f2a', OPENAI: '77aa' }
const LONG_NAME = 'The remarkably talkative assistant of Mister Bartholomew'
const NOW = new Date().toISOString()

const connection = (assistant: string): Connection => ({ id: assistant, assistant, host: assistant === 'ChatGPT' ? 'chatgpt.com' : 'claude.ai', since: NOW, lastUsed: NOW })

const STATES = [
  { state: 'nothing', keys: {}, assistants: [], recap: 'Nothing paints or writes yet. No assistant connected', marks: [] },
  { state: 'one-key', keys: { OPENAI: '77aa' }, assistants: ['Claude'], recap: 'Paints and writes with OpenAI. Connected to Claude', marks: ['openai', 'claude'] },
  { state: 'both-keys', keys: BOTH, painting: 'OPENAI', assistants: ['ChatGPT', 'Claude'], recap: 'Paints with OpenAI, writes with Gemini. Connected to ChatGPT and 1 more', marks: ['openai', 'gemini', 'openai'] },
  { state: 'long-name', keys: BOTH, painting: 'OPENAI', assistants: [LONG_NAME, 'Claude'], recap: `Paints with OpenAI, writes with Gemini. Connected to ${LONG_NAME} and 1 more`, marks: ['openai', 'gemini', 'claude'] },
] as const

const arrange = (server: FakeServer, state: (typeof STATES)[number]) => {
  if ('painting' in state) server.ai.choose({ painting: state.painting, writing: 'GEMINI' })
  server.connecting.connections = state.assistants.map(connection)
}

const expectNoViolations = async (page: Page, { without = [] }: { without?: string[] } = {}) => {
  const { violations } = await new AxeBuilder({ page }).disableRules(without).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`)).toEqual([])
}

const openMenu = async (page: Page) => {
  await page.getByRole('button', { name: /^Your menu/ }).click()
  return page.getByRole('menu')
}

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } })

    for (const state of STATES) {
      test(`the page and the menu tell what is set up, with ${state.state}`, async ({ page }) => {
        arrange(await useFakeApi(page, state), state)
        await page.goto('/ai')
        await expect(page.getByRole('region', { name: 'In Gemumasuta' }).getByRole('listitem')).toHaveCount(2)
        await expect(page.getByRole('list', { name: 'Your connections' }).getByRole('listitem')).toHaveCount(state.assistants.length)
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await expectNoViolations(page)
        await picture(page, `my-ai-${state.state}-${size}`)

        const menu = await openMenu(page)
        const entry = menu.getByRole('menuitem', { name: `AI ${state.recap}`, exact: true })
        await expect(entry).toBeVisible()
        expect(await entry.locator('[data-brand]').evaluateAll((marks) => marks.map((mark) => mark.getAttribute('data-brand')))).toEqual(state.marks)
        await expectNoSidewaysScroll(page)
        await expectNoViolations(page, { without: ['region'] })
        await picture(page, `my-ai-menu-${state.state}-${size}`, false)
      })
    }

    for (const { game, session } of STORIES) {
      test(`the recap fits into the menu of ${game}`, async ({ page }) => {
        if (size === 'phone') await page.setViewportSize({ width: 360, height: 740 })
        arrange(await useFakeApi(page, STATES[3]), STATES[3])
        await page.goto(`/sessions/${session}`)
        const menu = await openMenu(page)
        const entry = menu.getByRole('menuitem', { name: /^AI/ })
        await expect(entry).toContainText('Connected to')
        await expect(menu).toHaveCSS('transform', 'none')
        const lines = await entry.locator('[data-brand]').evaluateAll((marks) => marks.map((mark) => Math.round(mark.getBoundingClientRect().top)))
        expect(new Set(lines).size, 'who paints and who writes share one line').toBe(2)
        await expectNoSidewaysScroll(page)
        await picture(page, `my-ai-menu-${game}-${size}`, false)
      })
    }

    test('a link to the assistant ends there, although the keys arrive late', async ({ page }) => {
      const server = await useFakeApi(page, STATES[2])
      arrange(server, STATES[2])
      server.slowDown(/^\/ai$/, 700)
      await page.goto('/ai#assistant')
      await expect(page.getByRole('radio').first()).toBeAttached()
      const heading = page.getByRole('heading', { name: 'In your own assistant' })
      await expect(heading).toBeFocused()
      await expect(heading).toBeInViewport()
      await expect(page.getByRole('list', { name: 'Your connections' })).toBeInViewport()
    })
  })
}

test('everything fits on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  arrange(await useFakeApi(page, STATES[2]), STATES[2])
  await page.goto('/ai')
  await expect(page.getByRole('list', { name: 'Your connections' })).toBeVisible()
  for (const name of ['Claude Code', 'ChatGPT', 'Another', 'Claude']) {
    if (name === 'Claude Code') await page.getByText('Connect another assistant').click()
    await page.getByRole('group', { name: 'Which one do you use?' }).getByText(name, { exact: true }).click()
    await expectNoSidewaysScroll(page)
  }
  await page.getByRole('button', { name: 'Replace the key for OpenAI' }).click()
  await expectNoSidewaysScroll(page)
  await expectComfortableTargets(page)
  await picture(page, 'my-ai-narrow')
})

test('the menu says nothing before it knows, and does not jump', async ({ page }) => {
  const server = await useFakeApi(page, STATES[2])
  arrange(server, STATES[2])
  server.slowDown(/^\/(ai|connections)$/, 1000)
  await page.goto('/')
  const menu = await openMenu(page)
  const entry = menu.getByRole('menuitem', { name: /^AI/ })
  await expect(entry).toHaveText('AI')
  await expect(menu).toHaveCSS('transform', 'none')
  const before = await menu.boundingBox()
  await expect(entry).toContainText('Connected to ChatGPT')
  await expect(entry).toContainText('Paints with OpenAI')
  expect(await menu.boundingBox()).toEqual(before)
})

test('the menu leads to the page with the keyboard alone', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/')
  await page.getByRole('button', { name: /^Your menu/ }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Sourcebooks' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: /^AI/ })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'AI' })).toBeVisible()
})

test('the old address of the keys leads to them, after signing in too', async ({ page }) => {
  await useFakeApi(page, { signedIn: false })
  await page.goto('/profile#sources')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page).toHaveURL('/ai#keys')
  await expect(page.getByRole('heading', { name: 'In Gemumasuta' })).toBeFocused()
})

test('what did not load can be asked for again', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('GET', /^\/ai$/, 500, { times: 100 })
  server.fail('GET', /connections/, 500, { times: 100 })
  await page.goto('/ai')
  await expect(page.getByText("Your keys didn't load")).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText("Your connections didn't load")).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('No assistant is connected yet.')).toHaveCount(0)
  await picture(page, 'my-ai-trouble')
})
