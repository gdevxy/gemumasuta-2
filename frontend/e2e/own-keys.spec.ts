import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES, STORIES, striped } from './helpers'

const KEY = 'sk-a-very-secret-key-77aa'
const INES = '/campaigns/harmon/people/ines'
const PORTRAIT = 'img[src^="/api/pictures/"]:last-child'
const BOTH = { GEMINI: '4f2a', OPENAI: '77aa' }

const expectWellMade = async (page: Page) => {
  await expectNoSidewaysScroll(page)
  await expectComfortableTargets(page)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`)).toEqual([])
}

const sources = (page: Page) => page.getByRole('region', { name: 'Your picture and writing sources' })
const rowOf = (page: Page, name: string) => sources(page).getByRole('listitem').filter({ hasText: name })

for (const { name: size, ...viewport } of SIZES) {
  test.describe(size, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } })

    test.beforeEach(({ page }) => {
      page.on('pageerror', (error) => {
        throw error
      })
    })

    test('a key is added, and only its ending is shown', async ({ page }) => {
      await useFakeApi(page, { keys: {} })
      await page.goto('/profile#sources')
      await expect(rowOf(page, 'Gemini')).toContainText('Not connected')
      await expect(sources(page)).toContainText('Whoever made the key bills you for each use, apart from any subscription you have there.')
      await expect(sources(page).getByRole('radio')).toHaveCount(0)
      await expectWellMade(page)
      await picture(page, `sources-empty-${size}`)

      await page.getByRole('button', { name: 'Add a key for OpenAI' }).click()
      const field = page.getByLabel('Your OpenAI key')
      await expect(field).toBeFocused()
      await expect(field).toHaveAttribute('type', 'password')
      await expect(field).toHaveAttribute('autocomplete', 'off')
      await expect(page.getByRole('link', { name: 'Make a key at OpenAI' })).toHaveAttribute('href', 'https://platform.openai.com/api-keys')
      await expect(sources(page)).toContainText('OpenAI may ask you to verify your organisation before it paints.')
      await expectWellMade(page)
      await picture(page, `sources-adding-${size}`)

      await field.fill(`  ${KEY} `)
      await page.keyboard.press('Enter')
      await expect(rowOf(page, 'OpenAI')).toContainText('Key ending in 77aa')
      await expect(page.getByRole('button', { name: 'Replace the key for OpenAI' })).toBeFocused()
      await expect(field).toHaveCount(0)
      expect(await page.content()).not.toContain(KEY)
      await expect(sources(page).getByRole('radio')).toHaveCount(0)
      await expectWellMade(page)
      await picture(page, `sources-one-${size}`)

      await page.getByRole('button', { name: 'Replace the key for OpenAI' }).click()
      await expect(field).toHaveValue('')
    })

    test('a refused key stays in the field with the reason beneath it', async ({ page }) => {
      await useFakeApi(page)
      await page.goto('/profile')
      await page.getByRole('button', { name: 'Replace the key for Gemini' }).click()
      const field = page.getByLabel('Your Gemini key')
      await expect(page.getByRole('link', { name: 'Make a key at Google AI Studio' })).toHaveAttribute('href', 'https://aistudio.google.com/apikey')
      await expect(sources(page)).toContainText('Google may ask you to turn on billing before it paints.')
      await field.fill('wrong-key')
      await page.getByRole('button', { name: 'Keep this key' }).click()
      await expect(field).toHaveAccessibleDescription("Gemini doesn't accept this key. Check that you copied all of it and that it may be used.")
      await expect(field).toHaveValue('wrong-key')
      await expect(field).toBeFocused()
      await expectWellMade(page)
      await picture(page, `sources-refused-${size}`)

      await page.keyboard.press('Escape')
      await expect(field).toHaveCount(0)
      await expect(rowOf(page, 'Gemini')).toContainText('Key ending in 4f2a')
      await expect(page.getByRole('button', { name: 'Replace the key for Gemini' })).toBeFocused()
    })

    test('with a second key there is a choice, and removing one asks first', async ({ page }) => {
      const server = await useFakeApi(page)
      await page.goto('/profile')
      await page.getByRole('button', { name: 'Add a key for OpenAI' }).click()
      await page.getByLabel('Your OpenAI key').fill(KEY)
      await page.getByRole('button', { name: 'Keep this key' }).click()

      const paint = page.getByRole('group', { name: 'Paint with' })
      const write = page.getByRole('group', { name: 'Write with' })
      await expect(paint.getByRole('radio', { name: 'Gemini' })).toBeChecked()
      await expect(write.getByRole('radio', { name: 'Gemini' })).toBeChecked()
      await paint.getByText('OpenAI').click()
      await expect(paint.getByRole('radio', { name: 'OpenAI' })).toBeChecked()
      await expect.poll(() => server.ai.sources).toMatchObject({ painting: 'OPENAI', writing: 'GEMINI' })
      await expectWellMade(page)
      await picture(page, `sources-two-${size}`)

      await page.getByRole('button', { name: 'Remove the key for OpenAI' }).click()
      const question = page.getByRole('dialog', { name: 'Remove your OpenAI key?' })
      await expect(question).toContainText('Gemini paints for you from now on.')
      await expectWellMade(page)
      await picture(page, `sources-remove-${size}`, false)
      await question.getByRole('button', { name: 'Keep it' }).click()
      await expect(rowOf(page, 'OpenAI')).toContainText('Key ending in 77aa')
      await expect(page.getByRole('button', { name: 'Remove the key for OpenAI' })).toBeFocused()

      await page.getByRole('button', { name: 'Remove the key for OpenAI' }).click()
      await question.getByRole('button', { name: 'Remove it' }).click()
      await expect(rowOf(page, 'OpenAI')).toContainText('Not connected')
      await expect(paint).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Add a key for OpenAI' })).toBeFocused()
      expect(server.ai.sources).toMatchObject({ painting: 'GEMINI', writing: 'GEMINI' })
    })

    for (const { game, campaign, person } of STORIES) {
      test(`a person in ${game} can be painted with the other one`, async ({ page }) => {
        const server = await useFakeApi(page, { keys: BOTH })
        await page.goto(`/campaigns/${campaign}/people/${person}`)
        await page.getByRole('button', { name: 'Paint a portrait' }).click()
        const menu = page.getByRole('menu')
        await expect(menu.getByRole('menuitem')).toHaveText(['Paint with Gemini', 'Paint with OpenAI'])
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await picture(page, `paint-with-${game}-${size}`, false)
        await menu.getByRole('menuitem', { name: 'Paint with OpenAI' }).click()
        await expect(page.getByRole('button', { name: 'Paint again' })).toBeVisible()
        expect(server.requests).toContainEqual({ method: 'POST', path: `/campaigns/${campaign}/people/${person}/portrait?with=OPENAI`, body: undefined })
        await expectWellMade(page)
        await picture(page, `painted-${game}-${size}`)
      })

      test(`a person in ${game} gets a portrait without a key`, async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write'])
        const server = await useFakeApi(page, { keys: {} })
        await page.goto(`/campaigns/${campaign}/people/${person}`)
        const main = page.getByRole('main')
        await expect(main).toContainText('Paint it with your own key, or have it made in the Gemini app or ChatGPT and upload it here.')
        await expect(main.getByRole('button', { name: /^Paint/ })).toHaveCount(0)
        await expectWellMade(page)
        await picture(page, `keyless-${game}-${size}`)

        await main.getByLabel('What they look like').fill('Tall, in a wet coat')
        await main.getByRole('button', { name: 'Copy the description' }).click()
        await expect(page.getByText('Description copied')).toBeVisible()
        expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Look: Tall, in a wet coat')

        await main.getByLabel('Upload a picture').setInputFiles(await striped(page, 4000, 1000))
        const portrait = main.locator(PORTRAIT)
        await expect(portrait).toBeVisible()
        await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([2400, 600])
        expect(server.worlds.get(campaign)?.people.find(({ id }) => id === person)?.portraitId).not.toBeNull()
        await expectWellMade(page)
        await picture(page, `uploaded-wide-${game}-${size}`)

        await main.getByRole('link', { name: 'Paint it with your own key' }).click()
        await expect(page.getByRole('heading', { name: 'Your picture and writing sources' })).toBeInViewport()
      })
    }

    test('writing help without a key leads to the profile', async ({ page }) => {
      await useFakeApi(page, { keys: {} })
      for (const [name, path] of [['script', '/sessions/berth-nine'], ['people', '/campaigns/harmon/people']] as const) {
        await page.goto(path)
        if (name === 'people') await page.getByRole('button', { name: 'Write me someone' }).click()
        const text = page.getByText('Add a key in your profile to have things written for you. Everything can be written by hand.').first()
        await expect(text).toBeVisible()
        await expectNoSidewaysScroll(page)
        await expectComfortableTargets(page)
        await picture(page, `keyless-${name}-${size}`, name === 'script')
        await text.getByRole('link', { name: 'Add a key in your profile' }).click()
        const heading = page.getByRole('heading', { name: 'Your picture and writing sources' })
        await expect(heading).toBeInViewport()
        await expect(heading).toBeFocused()
      }
    })

    test('the evening after without a key leads to the profile too', async ({ page }) => {
      await useFakeApi(page, { keys: {} })
      await page.goto('/sessions/berth-nine/play')
      await page.getByRole('button', { name: 'Start the evening' }).click()
      await expect(page.getByRole('navigation', { name: 'Scenes' })).toBeVisible()
      await page.goto('/sessions/berth-nine/afterwards')
      await expect(page.getByRole('main').getByRole('link', { name: 'Add a key in your profile' })).toHaveAttribute('href', '/profile#sources')
      await expect(page.getByRole('button', { name: 'Write it down' })).toBeVisible()
      await expectWellMade(page)
      await picture(page, `keyless-afterwards-${size}`)
    })
  })
}

test('a tall photo from a phone stays whole', async ({ page }) => {
  await useFakeApi(page, { keys: {} })
  await page.goto(INES)
  await page.getByLabel('Upload a picture').setInputFiles(await striped(page, 1000, 4000))
  const portrait = page.getByRole('main').locator(PORTRAIT)
  await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([600, 2400])
  await expect(portrait).toHaveCSS('object-fit', 'contain')
  await picture(page, 'uploaded-tall')
})

test('what is no picture, and one the server refuses, are explained', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(INES)
  await page.getByLabel('Upload a picture').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a picture') })
  await expect(page.getByText("This picture can't be opened. Try a JPEG or a PNG.")).toBeVisible()
  server.fail('PUT', /portrait/, 422, { detail: 'This picture is too large. Use one of at most 8 MB.' })
  await page.getByLabel('Upload a picture').setInputFiles(await striped(page, 300, 400))
  await expect(page.getByText('This picture is too large. Use one of at most 8 MB.')).toBeVisible()
})

test('a key that worked and was revoked is named, and the reason is shown', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('POST', /portrait/, 503, { detail: 'Gemini no longer accepts your key. Replace it in your profile.' })
  await page.goto(INES)
  await page.getByRole('button', { name: 'Paint a portrait' }).click()
  await expect(page.getByRole('alert')).toContainText('Gemini no longer accepts your key. Replace it in your profile.')
})

test('with one key a portrait is painted at once', async ({ page }) => {
  const server = await useFakeApi(page)
  await page.goto(INES)
  await page.getByRole('button', { name: 'Paint a portrait' }).click()
  await expect(page.getByRole('button', { name: 'Paint again' })).toBeVisible()
  expect(server.requests).toContainEqual({ method: 'POST', path: `${INES}/portrait`, body: undefined })
})

test('while it is not known who paints, nothing is offered that could fail', async ({ page }) => {
  const server = await useFakeApi(page, { keys: {} })
  server.slowDown(/^\/ai$/, 1500)
  await page.goto(INES)
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue(/.+/)
  await expect(page.getByRole('button', { name: /^Paint/ })).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('link', { name: 'Paint it with your own key' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Paint/ })).toHaveCount(0)
})

test('a provider that cannot check a key keeps the earlier one', async ({ page }) => {
  const server = await useFakeApi(page)
  server.fail('PUT', /keys/, 503, { detail: 'Gemini could not check your key just now, so it was not kept. Try again in a moment.' })
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Replace the key for Gemini' }).click()
  await page.getByLabel('Your Gemini key').fill(KEY)
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Your Gemini key')).toHaveAccessibleDescription(/could not check your key just now/)
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(rowOf(page, 'Gemini')).toContainText('Key ending in 4f2a')
})

test('a key never reaches the address or the storage of the browser', async ({ page }) => {
  await useFakeApi(page)
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Add a key for OpenAI' }).click()
  await page.getByLabel('Your OpenAI key').fill(KEY)
  await page.keyboard.press('Enter')
  await expect(rowOf(page, 'OpenAI')).toContainText('Key ending in 77aa')
  const kept = await page.evaluate(() => JSON.stringify([location.href, { ...localStorage }, { ...sessionStorage }, document.cookie]))
  expect(kept).not.toContain(KEY)
})

test('a choice that is not saved goes back to what it was', async ({ page }) => {
  const server = await useFakeApi(page, { keys: BOTH })
  server.fail('PUT', /choice/, 500)
  await page.goto('/profile')
  const write = page.getByRole('group', { name: 'Write with' })
  await write.getByText('OpenAI').click()
  await expect(page.getByText(/^Not saved/)).toBeVisible()
  await expect(write.getByRole('radio', { name: 'Gemini' })).toBeChecked()
})

test('typing meanwhile is kept when a picture is brought in', async ({ page }) => {
  const server = await useFakeApi(page)
  server.slowDown(/portrait/, 1500)
  await page.goto(INES)
  await page.getByLabel('Upload a picture').setInputFiles(await striped(page, 300, 400))
  await expect(page.getByText('Bringing it in')).toBeVisible()
  await page.getByLabel('What they fear').fill('Being thanked')
  await expect.poll(() => server.worlds.get('harmon')?.people[0]).toMatchObject({ fears: 'Being thanked', portraitId: expect.any(String) })
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('where copying is not allowed the description can be selected', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await useFakeApi(page, { keys: {} })
  await page.goto(INES)
  await page.getByRole('button', { name: 'Copy the description' }).click()
  const instead = page.getByRole('dialog', { name: 'Copying is not allowed here' })
  await expect(instead).toContainText('Paint one character portrait')
  await picture(page, 'copy-by-hand', false)
  await instead.getByRole('button', { name: 'Close' }).last().click()
  await expect(page.getByRole('button', { name: 'Copy the description' })).toBeFocused()
})

test('an idea is still there after a look at the profile', async ({ page }) => {
  await useFakeApi(page, { keys: {} })
  await page.goto('/new')
  await page.getByRole('button', { name: 'Shadowrun, Sixth World' }).click()
  await page.getByLabel('What is it about?').fill('A truck nobody opens')
  await expectWellMade(page)
  await picture(page, 'keyless-idea')
  await page.getByRole('link', { name: 'Add a key in your profile' }).click()
  await expect(page.getByRole('heading', { name: 'Your picture and writing sources' })).toBeInViewport()
  await page.goBack()
  await expect(page.getByLabel('What is it about?')).toHaveValue('A truck nobody opens')
})

test('a key that is being tried can no longer be cancelled', async ({ page }) => {
  const server = await useFakeApi(page)
  server.slowDown(/keys/, 1500)
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Replace the key for Gemini' }).click()
  const field = page.getByLabel('Your Gemini key')
  await field.fill(KEY)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Trying it' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  await picture(page, 'sources-trying')
  await page.keyboard.press('Escape')
  await expect(field).toHaveValue(KEY)
  await expect(rowOf(page, 'Gemini')).toContainText('Key ending in 77aa')
  await expect(field).toHaveCount(0)
})

test('nothing is painted while a picture is brought in', async ({ page }) => {
  const server = await useFakeApi(page)
  server.slowDown(/people\/ines$/, 1500)
  await page.goto(INES)
  await page.getByLabel('What they fear').fill('Being thanked')
  await page.getByLabel('Upload a picture').setInputFiles(await striped(page, 300, 400))
  await expect(page.getByText('Bringing it in')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Paint a portrait' })).toBeDisabled()
  await picture(page, 'bringing-it-in')
  await expect(page.getByRole('button', { name: 'Paint again' })).toBeEnabled()
  expect(server.requests.filter(({ method, path }) => method === 'POST' && path.includes('portrait'))).toEqual([])
})

test('a key without billing is told what to do', async ({ page }) => {
  const server = await useFakeApi(page)
  const reason = 'Gemini asks for billing before it paints with your key. Turn it on at Google AI Studio, or upload a picture.'
  server.fail('POST', /portrait/, 503, { detail: reason })
  await page.goto(INES)
  await page.getByRole('button', { name: 'Paint a portrait' }).click()
  await expect(page.getByRole('alert')).toContainText(reason)
  await picture(page, 'without-billing')
})
