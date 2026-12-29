import { expect, type Page } from '@playwright/test'
import { hedgeProfile, hedgeStoryIn } from '../src/test/data/hedges'
import { games } from '../src/test/data/games'
import { useFakeApi as fakeApi } from './fake'

/** The made-up story, in a game with this key. */
export async function useHedgeStory(page: Page, key = 'hedges') {
  const { game, world, session } = hedgeStoryIn(key)
  const server = await fakeApi(page, { games: [...games.filter((other) => other.key !== key), game], combatProfile: hedgeProfile, stories: false })
  server.worlds.set(world.campaign.id, world)
  server.sessions.set(session.id, session)
  return { server, world, session }
}

export async function openScene(page: Page, name: string) {
  await page.goto('/sessions/hedge-row-1/play')
  await page.getByRole('button', { name: 'Start the session' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

export async function startFight(page: Page) {
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  await expect(page.getByRole('heading', { name: 'Round 1' })).toBeVisible()
}

export async function startHedgeFight(page: Page) {
  await openScene(page, 'The middle of the maze')
  await startFight(page)
}

export async function choose(page: Page, name: string) {
  await page.getByRole('region', { name: 'Turns' }).getByRole('button', { name: new RegExp(`^${name}`) }).click()
  const person = page.getByRole('region', { name, exact: true })
  await expect(person).toBeVisible()
  return person
}
