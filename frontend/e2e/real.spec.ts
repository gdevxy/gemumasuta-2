import { expect, test, type Page } from '@playwright/test'
import { copySample, picture, removeStory, striped } from './helpers'

const STORIES: { game: string; sample: string; campaign: string; scene: string; fight: string; hidden: string; hurt: string; damage?: string }[] = [
  { game: 'shadowrun', sample: 'Berth Nine', campaign: 'The Harmon Files', scene: 'The Wet Match', fight: 'The coast road', hidden: 'Maren', hurt: 'Joss' },
  { game: 'paranoia', sample: 'The Missing Minute', campaign: 'The Happiest Sector', scene: 'Briefing Room Six', fight: 'Timekeeping', hidden: 'Left', hurt: 'Spare' },
  { game: 'fifth-edition', sample: 'Everybody has bread', campaign: 'The Night Mill', scene: 'The Ladle', fight: 'Nine stones', hidden: 'The baker', hurt: 'The singer', damage: '7' },
  { game: 'draw-steel', sample: 'Until the last cart', campaign: 'The Bridge of Nine Saints', scene: 'Take that end', fight: 'Nine feet wide', hidden: 'Shieldbearer 1', hurt: 'Kettrick Vane', damage: '45' },
]

let copied: string | null = null

test.skip(!process.env.REAL_API, 'Set REAL_API=http://localhost:8080 to run against the real backend')
test.describe.configure({ timeout: 60_000 })
test.use({ actionTimeout: 10_000 })

test.afterEach(async ({ page }) => {
  if (copied) await removeStory(page, copied)
  copied = null
})

/** The players' screen, keeping every message the server ever sends it. */
const openTable = async (page: Page, link: string) => {
  const table = await page.context().newPage()
  await table.addInitScript(() => {
    const heard: string[] = []
    Object.assign(window, { heard })
    window.EventSource = class extends EventSource {
      constructor(url: string | URL) {
        super(url)
        this.addEventListener('table', ({ data }: MessageEvent<string>) => heard.push(data))
      }
    }
  })
  await table.goto(link)
  return { table, heard: () => table.evaluate(() => (window as unknown as { heard: string[] }).heard) }
}

for (const story of STORIES) {
  test(`an evening of ${story.game} on the real backend`, async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Go on without an account' }).click()
    const { campaignId, sessionId } = await copySample(page, story.sample)
    copied = campaignId
    await expect(page).toHaveURL(new RegExp(sessionId))

    await page.getByRole('link', { name: story.scene, exact: true }).first().click()
    await page.getByLabel('Paragraph 1', { exact: true }).fill('It snows tonight.')
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Paragraph 1', { exact: true })).toHaveValue('It snows tonight.')

    await page.goto(`/sessions/${sessionId}`)
    await page.getByRole('button', { name: 'Empty scene' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Untitled scene' })).toBeAttached()
    await page.getByLabel('Paragraph 1', { exact: true }).fill('A corner nobody thought of.')
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()

    await page.getByRole('link', { name: 'Play', exact: true }).click()
    await page.getByRole('button', { name: 'Start the session' }).click()
    const scenes = page.getByRole('navigation', { name: 'Scenes' })
    await scenes.getByRole('button', { name: story.scene }).click()
    const paragraphs = page.getByRole('group', { name: 'Read aloud' }).getByRole('button')
    await expect(paragraphs.first()).toContainText('It snows tonight.')
    await page.getByRole('button', { name: 'Read, next' }).click()
    await expect(paragraphs.nth(1)).toHaveAttribute('aria-current', 'step')
    const secret = page.getByRole('region', { name: "What they've learned" }).getByRole('button').first()
    await secret.click()
    await expect(secret).toHaveAttribute('aria-pressed', 'true')

    await scenes.getByRole('button', { name: story.fight }).click()
    await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
    const turns = page.getByRole('region', { name: 'Turns' })
    const fighter = (name: string) => page.locator(`[data-token][aria-label^="${name},"]`)
    const hiddenId = await fighter(story.hidden).getAttribute('data-token')
    await turns.getByRole('button', { name: new RegExp(`^${story.hidden}`) }).click()
    await page.getByRole('button', { name: 'Hide', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Reveal', exact: true })).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: 'Not saved' })).toHaveCount(0)

    const popup = page.waitForEvent('popup')
    await page.getByRole('button', { name: 'Show the table' }).click()
    const window = await popup
    await window.waitForURL(/\/table\//)
    const link = window.url()
    await window.close()
    await page.getByRole('button', { name: 'Good' }).click()
    const { table, heard } = await openTable(page, link)
    await expect(table.getByText('Round 1')).toBeVisible()
    const messages = (await heard()).length
    await turns.getByRole('button', { name: /^(First turn|Go now)/ }).first().click()
    await turns.getByRole('button', { name: new RegExp(`^${story.hurt}`) }).click()
    const details = page.getByRole('region', { name: story.hurt, exact: true })
    if (story.damage) await details.getByRole('textbox', { name: 'How much' }).fill(story.damage)
    await details.getByRole('group').first().getByRole('button').first().click()
    await expect(table.locator(`[aria-label^="${story.hurt},"]`)).toHaveAttribute('aria-label', /, (hurt|bloodied|winded)/)

    await page.getByRole('toolbar', { name: 'Map' }).getByRole('button', { name: /^(Blast|Sphere|Cube)$/ }).first().click()
    await page.getByRole('textbox', { name: 'Name of the area' }).fill('Fog')
    await page.getByRole('button', { name: 'Leave it on the map' }).click()
    await expect(table.locator('.map-area-name')).toHaveText('Fog')
    await page.getByRole('button', { name: 'Undo: Fog left on the map' }).click()
    await expect(table.locator('.map-area-name')).toHaveCount(0)
    await details.getByRole('button', { name: /^Join the/ }).click()
    await expect(table.locator(`[aria-label^="${story.hurt}, ally"]`)).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: `Undo: ${story.hurt}` }).click()
    await expect(table.locator(`[aria-label^="${story.hurt}, opponent"]`)).toBeVisible()

    const everything = await heard()
    expect(everything.length).toBeGreaterThan(messages)
    expect(hiddenId).toBeTruthy()
    for (const message of everything) {
      expect(message).not.toContain(hiddenId)
      expect((JSON.parse(message) as { tokens: { name: string }[] }).tokens.map(({ name }) => name)).not.toContain(story.hidden)
    }

    await page.getByRole('button', { name: 'It ends another way' }).click()
    await page.getByLabel('How did it end?').fill('Everybody sat down')
    await page.getByRole('button', { name: 'End the fight' }).click()
    await expect(table.getByText('The fight is over.')).toBeVisible()
    await page.getByRole('link', { name: 'Afterwards' }).click()
    await expect(page.getByText(/Everybody sat down/)).toBeVisible()

    await page.getByRole('link', { name: 'Stories' }).click()
    const card = page.getByRole('article').filter({ has: page.locator(`a[href="/campaigns/${campaignId}"]`) })
    await card.getByRole('button', { name: `Remove ${story.campaign}` }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Remove it' }).click()
    await expect(card).toHaveCount(0)
    copied = null
  })
}

test('a chosen name, vignette and language outlast signing out on the real backend', async ({ page }) => {
  const signIn = async () => {
    await page.getByRole('button', { name: 'Go on without an account' }).click()
    await page.getByRole('button', { name: /^Your menu/ }).click()
    await page.getByRole('menuitem', { name: /^Profile/ }).click()
  }
  const saved = () => page.waitForResponse((answer) => answer.url().endsWith('/api/me') && answer.request().method() === 'PUT' && answer.ok())
  await page.goto('/')
  await signIn()
  const before = await page.evaluate(async () => (await fetch('/api/me')).json() as Promise<{ name: string; vignette: string | null; language: string | null }>)
  try {
    const name = page.getByLabel('Your name')
    await name.fill('Vader')
    await Promise.all([saved(), name.press('Enter')])
    await Promise.all([saved(), page.getByText('The dungeon').click()])

    await Promise.all([saved(), page.getByText('Português').click()])
    await page.getByRole('button', { name: 'Your menu, Vader' }).click()
    await expect(page.getByRole('menuitem', { name: 'Profile, you play in Português' })).toBeVisible()
    const signedOut = page.waitForResponse((answer) => answer.url().endsWith('/api/sign-out') && answer.ok())
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await signedOut
    await page.goto('/')
    await signIn()
    await expect(page.getByRole('heading', { level: 1, name: 'Vader' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'The dungeon' })).toBeChecked()
    await expect(page.getByRole('radio', { name: 'Português' })).toBeChecked()
  } finally {
    await page.evaluate(async (look) => {
      const token = /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? ''
      await fetch('/api/me', { method: 'PUT', body: JSON.stringify(look), headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(token) } })
    }, { ...before, language: before.language ?? 'en' })
  }
})

test('a story keeps the language it is given on the real backend', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  const { campaignId } = await copySample(page, 'Berth Nine')
  copied = campaignId
  const saved = page.waitForResponse((answer) => answer.url().endsWith(`/api/campaigns/${campaignId}`) && answer.request().method() === 'PUT' && answer.ok())
  await page.getByRole('button', { name: /language (for|of) the story/i }).click()
  await page.getByRole('menuitemradio', { name: 'Nederlands' }).click()
  await saved
  await page.reload()
  await expect(page.getByRole('button', { name: 'Language of the story: Nederlands' })).toBeVisible()
  await page.goto('/')
  await expect(page.locator('article', { has: page.locator(`a[href="/campaigns/${campaignId}"]`) })).toContainText('Nederlands')
})

test('a scene keeps its own time, season and weather on the real backend', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  const { campaignId } = await copySample(page, 'Everybody has bread')
  copied = campaignId
  await page.getByRole('link', { name: 'The Ladle', exact: true }).first().click()
  const choose = (group: string, name: string) => page.getByRole('group', { name: group, exact: true }).getByText(name, { exact: true }).click()
  await choose('What it looks like', 'Forest')
  await choose('Time of day', 'Morning')
  const saved = page.waitForResponse((answer) => answer.request().method() === 'PUT' && answer.ok() && /"weather":"SNOW"/.test(answer.request().postData() ?? ''))
  await choose('Weather', 'Snow')
  await saved
  await page.reload()
  for (const name of ['Forest', 'Morning', 'Winter', 'Snow']) await expect(page.getByRole('radio', { name, exact: true })).toBeChecked()
  await expect(page.locator('img[src="/scenes/forest/morning-winter-snow.avif"]')).toHaveCount(1)
})

const localGameMaster = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Go on without an account' }).click()
  await expect(page.getByRole('button', { name: /^Your menu/ })).toBeVisible()
  const { providers } = await page.evaluate(async () => (await fetch('/api/ai')).json() as Promise<{ providers: { keyEnding: string | null }[] }>)
  test.skip(providers.some(({ keyEnding }) => keyEnding), 'The local game master has keys of their own, which are left alone')
}

const canReachGoogle = () => fetch('https://generativelanguage.googleapis.com/', { signal: AbortSignal.timeout(5000) }).then(() => true, () => false)

test.describe('without a key on the real backend', () => {
  test('the sources start empty', async ({ page }) => {
    await localGameMaster(page)
    await page.goto('/ai#keys')
    const sources = page.getByRole('region', { name: 'In Gemumasuta' })
    await expect(sources.getByRole('listitem')).toHaveText([/Gemini.*Not connected/s, /OpenAI.*Not connected/s])
    await expect(sources.getByRole('radio')).toHaveCount(0)
    await picture(page, 'real-sources-empty')
  })

  test('Google refuses a made-up key, and it is not kept', async ({ page }) => {
    test.skip(!(await canReachGoogle()), 'Google cannot be reached from here')
    await localGameMaster(page)
    await page.goto('/ai#keys')
    await page.getByRole('button', { name: 'Add a key for Gemini' }).click()
    const field = page.getByLabel('Your Gemini key')
    await field.fill('an-invented-key-that-opens-nothing')
    await page.getByRole('button', { name: 'Keep this key' }).click()
    await expect(field).toHaveAccessibleDescription("Gemini doesn't accept this key. Check that you copied all of it and that it may be used.", { timeout: 20_000 })
    await picture(page, 'real-key-refused')
    await page.reload()
    await expect(page.getByRole('listitem').filter({ hasText: 'Gemini' })).toContainText('Not connected')
  })

  test('a person gets a portrait that was made elsewhere', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await localGameMaster(page)
    copied = (await copySample(page, 'Berth Nine')).campaignId
    await page.goto(`/campaigns/${copied}/people`)
    await page.getByRole('main').locator(`a[href^="/campaigns/${copied}/people/"]`).first().click()
    const main = page.getByRole('main')
    await expect(main.getByRole('link', { name: 'Paint it with your own key' })).toBeVisible()
    await expect(main.getByRole('button', { name: /^Paint/ })).toHaveCount(0)

    await main.getByLabel('What they look like').fill('Tall, in a wet coat')
    await main.getByRole('button', { name: 'Copy the description' }).click()
    await expect(page.getByText('Description copied')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Look: Tall, in a wet coat')

    await main.getByLabel('Upload a picture').setInputFiles(await striped(page, 600, 800))
    const portrait = main.locator('img[src^="/api/pictures/"]:last-child')
    const size = () => portrait.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])
    await expect.poll(size).toEqual([600, 800])
    const address = await portrait.getAttribute('src')
    await page.reload()
    await expect(portrait).toHaveAttribute('src', address ?? '')
    await expect.poll(size).toEqual([600, 800])
    await expect(main.getByRole('button', { name: /^Paint/ })).toHaveCount(0)
    await picture(page, 'real-uploaded')
  })
})
