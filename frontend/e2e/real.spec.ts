import { expect, test, type Page } from '@playwright/test'

const STORIES = [
  { game: 'shadowrun', sample: 'Berth Nine', campaign: 'The Harmon Files', scene: 'The Wet Match', fight: 'The coast road', hidden: 'Maren', hurt: 'Joss' },
  { game: 'paranoia', sample: 'The Missing Minute', campaign: 'The Happiest Sector', scene: 'Briefing Room Six', fight: 'Timekeeping', hidden: 'Left', hurt: 'Spare' },
]

let copied: string | null = null

test.skip(!process.env.REAL_API, 'Set REAL_API=http://localhost:8080 to run against the real backend')
test.describe.configure({ timeout: 60_000 })
test.use({ actionTimeout: 10_000 })

const removeCopy = (page: Page, campaignId: string) => page.evaluate(async (id) => {
  const token = /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? ''
  await fetch(`/api/campaigns/${id}`, { method: 'DELETE', headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) } })
}, campaignId)

test.afterEach(async ({ page }) => {
  if (copied) await removeCopy(page, copied)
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
    const answer = page.waitForResponse((response) => /\/api\/samples\/.+/.test(response.url()))
    await page.getByRole('button', { name: story.sample }).click()
    const { campaignId, sessionId } = (await (await answer).json()) as { campaignId: string; sessionId: string }
    copied = campaignId
    await expect(page).toHaveURL(new RegExp(sessionId))

    await page.getByRole('link', { name: story.scene, exact: true }).first().click()
    await page.getByLabel('Paragraph 1', { exact: true }).fill('It snows tonight.')
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Paragraph 1', { exact: true })).toHaveValue('It snows tonight.')

    await page.getByRole('link', { name: 'Play', exact: true }).click()
    await page.getByRole('button', { name: 'Start the evening' }).click()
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
    await page.getByRole('region', { name: story.hurt, exact: true }).getByRole('group').first().getByRole('button').first().click()
    await expect(table.locator(`[aria-label^="${story.hurt},"]`)).toHaveAttribute('aria-label', /, hurt/)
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
