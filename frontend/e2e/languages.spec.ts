import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { waitingStory } from '../src/test/data/suggestions'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES } from './helpers'

const ALL = ['English', 'Français', 'Deutsch', 'Italiano', 'Español', 'Português', 'Nederlands']
const SCREENS = [{ name: 'small', width: 360, height: 640 }, ...SIZES]

const openMenu = async (page: Page) => {
  await page.getByRole('button', { name: /^Your menu/ }).click()
  return page.getByRole('menu')
}
const chooseLanguage = async (page: Page, language: string) => {
  await page.goto('/profile')
  await page.getByText(language, { exact: true }).click()
}

/** Nothing of the menu is unreadable or unreachable for assistive technology. */
const expectAccessible = async (page: Page, part: string) => {
  const { violations } = await new AxeBuilder({ page }).include(part).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  expect(violations.flatMap(({ id, nodes }) => nodes.map(({ target, failureSummary }) => `${id}: ${target.join(' ')} ${failureSummary}`))).toEqual([])
}

for (const { name: size, ...viewport } of SCREENS) {
  test.describe(size, () => {
    test.use({ viewport })

    for (const { game, session } of STORIES) {
      test(`the menu of ${game} shows the language at a glance`, async ({ page }) => {
        const server = await useFakeApi(page)
        await page.goto(`/sessions/${session}`)
        const menu = await openMenu(page)
        const entry = menu.getByRole('menuitem', { name: 'Profile, you play in English' })
        await expect(entry.locator('[data-flag=en]')).toBeInViewport()
        await expect(menu).toHaveCSS('transform', 'none')
        await expectComfortableTargets(page)
        await expectNoSidewaysScroll(page)
        await picture(page, `language-menu-${game}-${size}`, false)
        await expectAccessible(page, '[role=menu]')

        await entry.click()
        const languages = page.getByRole('group', { name: 'I play in' })
        await expect(languages.getByRole('radio')).toHaveCount(ALL.length)
        for (const name of ALL) await expect(languages.getByRole('radio', { name })).toBeAttached()
        await expect(languages.getByRole('radio', { name: 'English' })).toBeChecked()
        await languages.getByText('Português').click()
        await expect(languages.getByRole('radio', { name: 'Português' })).toBeChecked()
        await expect((await openMenu(page)).getByRole('menuitem', { name: 'Profile, you play in Português' })).toBeVisible()
        await expect.poll(() => server.requests.filter(({ method }) => method === 'PUT').map(({ body }) => body)).toEqual([{ name: 'Robin', vignette: null, language: 'pt' }])
      })
    }

    test('the languages are chosen in the profile', async ({ page }) => {
      await useFakeApi(page)
      await page.goto('/profile')
      await expect(page.getByText('New stories are written in it. The ones you have keep theirs.')).toBeVisible()
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `language-choice-${size}`)
      await expectAccessible(page, 'main')
    })

    test('the language of a new story is seen and changed on the way', async ({ page }) => {
      await useFakeApi(page)
      await page.goto('/new')
      await page.getByRole('button', { name: 'Fifth Edition' }).click()
      const picker = page.getByRole('button', { name: /^Language of the story/ })
      await expect(picker).toHaveText('English')
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `language-idea-${size}`)
      await picker.click()
      await picture(page, `language-idea-open-${size}`, false)
      await expectAccessible(page, '[role=menu]')
      await page.getByRole('menuitemradio', { name: 'Deutsch' }).click()
      await expect(picker).toHaveText('Deutsch')

      await page.getByRole('list', { name: 'Examples' }).getByRole('button').first().click()
      await page.getByRole('button', { name: 'Ask me five questions' }).click()
      await page.locator('main button[aria-pressed]').first().click()
      await picker.click()
      await page.getByRole('menuitemradio', { name: 'Français' }).click()
      await expect(page.getByText('Your story will be in Français. These questions and your answers stay as they are.')).toBeVisible()
      await expectNoSidewaysScroll(page)
      await expectComfortableTargets(page)
      await picture(page, `language-questions-${size}`)

      await page.goto('/')
      await page.evaluate(() => {
        const plan = JSON.parse(localStorage.getItem('gemumasuta-new-story') ?? '{}') as Record<string, unknown>
        const session = { title: 'Übermäßige Höflichkeit', recap: '', opening: 'Es regnet. Natürlich regnet es.', timeline: [], scenes: [] }
        const outline = { title: 'ÉTRANGES CHÂTEAUX À GRÜß', premise: 'Ça commence où ça finit, à Évreux.', tone: 'Doux-amer', secrets: [], people: [], session }
        localStorage.setItem('gemumasuta-new-story', JSON.stringify({ ...plan, outline }))
      })
      await page.goto('/new')
      await expect(page.getByLabel('Title of the story')).toHaveValue(/ÉTRANGES/)
      await expect(picker).toHaveText('Français')
      await expectNoSidewaysScroll(page)
      await picture(page, `language-review-${size}`)
    })

    test('the library shows the language of every story that has one', async ({ page }) => {
      const server = await useFakeApi(page)
      const languages = ['en', 'de', 'pt', null] as const
      for (const [index, { campaign }] of [...server.worlds.values()].entries()) campaign.language = languages[index] ?? null
      server.suggestions.set('waiting-story', { ...waitingStory(), language: 'es' })
      await page.goto('/')
      await expect(page.locator('article', { hasText: 'The Smile Quota' })).toContainText('Deutsch')
      await expect(page.locator('article', { hasText: 'The Harmon Files' }).locator('[data-flag="en"]')).toBeVisible()
      await expect(page.locator('article', { hasText: 'The Bridge of Nine Saints' }).locator('[data-flag]')).toHaveCount(0)
      await expect(page.getByRole('region', { name: 'Waiting for you' }).locator('[data-flag="es"]')).toBeVisible()
      await expect(page.getByRole('region', { name: 'Waiting for you' }).locator('[data-ribbon]')).toBeVisible()
      await expectNoSidewaysScroll(page)
      await picture(page, `language-library-${size}`)
    })

    for (const { game, campaign, session, scene } of STORIES) {
      test(`long words and accents fit in ${game}`, async ({ page }) => {
        const server = await useFakeApi(page)
        const world = server.worlds.get(campaign)
        const told = server.sessions.get(session)
        const first = told?.scenes.find(({ id }) => id === scene)
        if (!world || !told || !first) throw new Error('No story to rename')
        Object.assign(world.campaign, { title: 'Ärger im Straßenbahnbetriebshof', language: 'de' })
        told.title = 'ÜBER ÉTÉ, ÇÀ ET LÀ: Donaudampfschifffahrtsgesellschaft'
        first.name = 'ÀÉÇÜß Geschwindigkeitsbegrenzung'
        await page.goto(`/sessions/${session}`)
        const picker = page.getByRole('button', { name: /^Language of the story/ })
        await expect(picker).toHaveText('Deutsch')
        await page.addStyleTag({ content: '* { hyphens: manual !important }' })
        await expectNoSidewaysScroll(page)
        await page.reload()
        await expect(page.getByLabel('Title of the session')).toHaveValue(/ÜBER/)
        expect(await page.getByLabel('Title of the session').evaluate((field) => [field.closest('[lang]')?.getAttribute('lang'), field.scrollHeight - field.clientHeight])).toEqual(['de', 0])
        await expect(page.getByRole('heading', { name: 'About the story' }).locator('xpath=ancestor-or-self::*[@lang][1]')).toHaveAttribute('lang', 'en')
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await picture(page, `language-story-${game}-${size}`)
        await page.goto(`/sessions/${session}/scenes/${scene}`)
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeAttached()
        await expectNoSidewaysScroll(page)
        await picture(page, `language-scene-${game}-${size}`)
        await page.goto(`/sessions/${session}/play`)
        await expect(page.getByRole('heading', { level: 1, name: /^ÜBER/ })).toBeVisible()
        await expectNoSidewaysScroll(page)
        await picture(page, `language-play-${game}-${size}`, false)
      })
    }
  })
}

test.describe('a browser that asks for French', () => {
  test.use({ locale: 'fr-BE' })

  test('is offered French, and nothing is saved until it is chosen', async ({ page }) => {
    const server = await useFakeApi(page)
    await page.goto('/profile')
    await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked()
    await expect((await openMenu(page)).getByRole('menuitem', { name: 'Profile, you play in Français' })).toBeVisible()
    expect(server.requests.filter(({ method }) => method === 'PUT')).toEqual([])
  })
})

test('the choice works with the keyboard alone', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/profile')
  await page.getByLabel('Your name').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: 'English' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Français' })).toBeFocused()
  await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: 'The tavern' })).toBeFocused()
})

test('a language that is not saved goes back, and says so', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('PUT', /^\/me$/, 500)
  await chooseLanguage(page, 'Italiano')
  await expect(page.getByText(/^Not saved/)).toBeVisible()
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked()
})

test('the language and the rest of the profile never undo each other', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/profile')
  await page.getByText('The dungeon').click()
  await page.getByLabel('Your name').fill('Vader')
  await page.getByLabel('Your name').press('Enter')
  await page.getByText('Español').click()
  await page.getByText('The tavern').click()
  await expect(page.getByRole('radio', { name: 'The tavern' })).toBeChecked()
  await expect.poll(() => server.requests.filter(({ method }) => method === 'PUT')).toHaveLength(4)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Vader' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'The tavern' })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'Español' })).toBeChecked()
})

test('two quick choices end with the last one, everywhere', async ({ page }) => {
  const server = await useFakeApi(page)
  server.slowDown(/^\/me$/, 300)
  await chooseLanguage(page, 'Español')
  await page.getByText('Deutsch').click()
  await page.getByText('The dungeon').click()
  const sent = () => server.requests.filter(({ method }) => method === 'PUT').map(({ body }) => body)
  await expect.poll(sent).toHaveLength(3)
  expect(sent().at(-1)).toEqual({ name: 'Robin', vignette: 'DUNGEON', language: 'de' })
  await expect((await openMenu(page)).getByRole('menuitem', { name: 'Profile, you play in Deutsch' })).toBeVisible()
})

const languagesSent = (requests: { method: string; path: string; body: unknown }[], path: RegExp) =>
  requests.filter((request) => request.method === 'POST' && path.test(request.path)).map(({ body }) => (body as { language: unknown }).language)

const answerAll = async (page: Page) => {
  for (let question = 1; question <= 5; question++) {
    await expect(page.getByRole('button', { name: `Question ${question} of 5` })).toHaveAttribute('aria-current', 'step')
    await page.locator('main button[aria-pressed]').first().click()
  }
}

test('nobody has to touch the language: an English example still becomes a French story', async ({ page }) => {
  const server = await useFakeApi(page, { stories: false })
  await chooseLanguage(page, 'Français')
  await page.getByRole('link', { name: 'Stories' }).click()
  await page.getByRole('link', { name: 'New story' }).click()
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await page.getByRole('list', { name: 'Examples' }).getByRole('button').first().click()
  await page.getByRole('button', { name: 'Ask me five questions' }).click()
  await answerAll(page)
  await page.getByRole('button', { name: 'Keep this story' }).click()
  await expect(page).toHaveURL(/\/sessions\/session-new/)
  expect(languagesSent(server.requests, /questions|outline|^\/campaigns$/)).toEqual(['fr', 'fr', 'fr'])
  expect([...server.worlds.values()].map(({ campaign }) => campaign.language)).toEqual(['fr'])
})

test('another language on the way counts for this story only, and new questions can be undone', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/new')
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await page.getByLabel('What is it about?').fill('A quiet lift')
  await page.getByRole('button', { name: 'Ask me five questions' }).click()
  await page.locator('main button[aria-pressed]').first().click()
  const picker = page.getByRole('button', { name: /^Language of the story/ })
  await picker.click()
  await page.getByRole('menuitemradio', { name: 'Deutsch' }).click()
  await page.reload()
  await expect(picker).toHaveText('Deutsch')
  await expect(page.getByRole('button', { name: /Change the answer/ })).toHaveCount(1)

  await page.getByRole('button', { name: 'Ask me new ones in Deutsch' }).click()
  await expect(page.getByText('New questions, without your answers')).toBeVisible()
  await expect(page.getByRole('button', { name: /Change the answer/ })).toHaveCount(0)
  await expect(page.getByText(/^Your story will be in/)).toBeHidden()
  expect(languagesSent(server.requests, /questions/)).toEqual(['en', 'de'])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: /Change the answer/ })).toHaveCount(1)
  await expect(picker).toHaveText('Deutsch')

  await page.getByRole('button', { name: 'Start over' }).click()
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await expect(picker).toHaveText('English')
  expect(server.requests.filter(({ path, method }) => path === '/me' && method === 'PUT')).toEqual([])
})

test('a story from before gets a language, and only its own words are marked with it', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto('/sessions/berth-nine')
  await page.getByRole('button', { name: 'Choose a language for the story' }).click()
  await expect(page.getByRole('menuitemradio', { name: 'English' })).toBeFocused()
  await page.getByRole('menuitemradio', { name: 'Français' }).click()
  await expect.poll(() => server.worlds.get('harmon')?.campaign.language).toBe('fr')
  await expect(page.getByRole('link', { name: 'The Harmon Files' }).locator('[lang=fr]')).toBeVisible()
  expect(await page.locator('[lang=fr]').getByText('About the story').count()).toBe(0)
  expect(server.worlds.get('harmon')?.campaign.title).toBe('The Harmon Files')
})
