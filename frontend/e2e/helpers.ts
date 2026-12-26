import { expect, type Page } from '@playwright/test'

export const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
]

export const STORIES = [
  { game: 'shadowrun', campaign: 'harmon', title: 'The Harmon Files', session: 'berth-nine', scene: 'scene-floor', person: 'tolliver' },
  { game: 'paranoia', campaign: 'smile-quota', title: 'The Smile Quota', session: 'perfect-day', scene: 'scene-pumps', person: 'gus' },
  { game: 'fifth-edition', campaign: 'the-night-mill', title: 'The Night Mill', session: 'the-night-mill-1', scene: 'the-night-mill-scene-2', person: 'wenna' },
  { game: 'draw-steel', campaign: 'nine-saints', title: 'The Bridge of Nine Saints', session: 'nine-saints-1', scene: 'nine-saints-scene-2', person: 'vane' },
]

export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, 'the page scrolls sideways').toBeLessThanOrEqual(0)
}

/** Controls a finger has to hit, apart from links inside running text. */
export async function expectComfortableTargets(page: Page) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, a, select, summary')]
      .filter((element) => {
        const { width, height } = element.getBoundingClientRect()
        const overlay = getComputedStyle(element, '::after').position === 'absolute'
        const insideText = getComputedStyle(element).display === 'inline'
        return width > 0 && height > 0 && !overlay && !insideText && (height < 43.5 || width < 43.5)
      })
      .map((element) => element.getAttribute('aria-label') ?? element.textContent),
  )
  expect(small).toEqual([])
}

export async function picture(page: Page, name: string, fullPage = true) {
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode().catch(() => undefined))]))
  await page.screenshot({ path: `test-results/pictures/${name}.png`, fullPage, animations: 'disabled' })
}

/** Copies a ready-made story on the real backend, starting from the page with all stories. */
export async function copySample(page: Page, title: string) {
  const answer = page.waitForResponse((response) => /\/api\/samples\/.+/.test(response.url()))
  await page.getByRole('button', { name: title }).click()
  return (await (await answer).json()) as { campaignId: string; sessionId: string }
}

export const removeStory = (page: Page, campaignId: string) => page.evaluate(async (id) => {
  const token = /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? ''
  await fetch(`/api/campaigns/${id}`, { method: 'DELETE', headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) } })
}, campaignId)
