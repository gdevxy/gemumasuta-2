import { expect, test, type Page } from '@playwright/test'
import { useFakeApi } from './fake'

const startFight = async (page: Page, session: string, scene: string) => {
  await page.goto(`/sessions/${session}/play`)
  await page.getByRole('button', { name: 'Start the evening' }).click()
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: scene }).click()
  await page.getByRole('button', { name: 'Start the fight' }).filter({ visible: true }).click()
  await expect(page.getByRole('heading', { name: 'Round 1' })).toBeVisible()
}

test.beforeEach(({ page }) => useFakeApi(page).then(() => undefined))

test('hit points run down in fifth edition, for several at once', async ({ page }) => {
  await startFight(page, 'the-night-mill-1', 'Nine stones')
  const turns = page.getByRole('region', { name: 'Turns' })
  await turns.getByRole('button', { name: /^The drowned ox/ }).click()
  const ox = page.getByRole('region', { name: 'The drowned ox' })
  await ox.getByRole('textbox', { name: 'How much' }).fill('27')
  await ox.getByText('Others as well').click()
  await ox.getByRole('group', { name: 'The baker' }).getByRole('button', { name: 'Half' }).click()
  await ox.getByRole('button', { name: 'Hit 2' }).click()

  await expect(turns.getByRole('button', { name: /^The drowned ox/ })).toContainText('Bloodied, 25 left')
  await expect(turns.getByRole('button', { name: /^The baker/ })).toContainText('Out')

  await ox.getByText('Add a condition').click()
  await ox.getByRole('button', { name: 'Prone', exact: true }).click()
  await expect(page.getByRole('button', { name: /^The drowned ox, opponent, bloodied, prone/ })).toBeVisible()
  await ox.getByRole('button', { name: 'Prone, end it' }).click()
  await expect(ox.getByRole('list', { name: 'Conditions' })).toBeHidden()
})

test('sides take turns in draw steel, and a squad goes together', async ({ page }) => {
  await startFight(page, 'nine-saints-1', 'Nine feet wide')
  const turns = page.getByRole('region', { name: 'Turns' })
  const reavers = turns.getByRole('group', { name: 'Reaver' })
  await expect(turns.getByText('Who goes now?')).toBeVisible()
  await expect(reavers).toContainText('8 of 8 standing')

  await turns.getByRole('button', { name: 'Go now, Reaver' }).click()
  await expect(turns.getByText('Now one of the heroes')).toBeVisible()
  await turns.getByRole('button', { name: 'Go now, Aurel' }).click()
  await expect(turns.getByText('Now somebody on your side')).toBeVisible()
  await expect(turns.getByRole('button', { name: 'Went now, Reaver' })).toBeVisible()

  await reavers.getByRole('button', { name: /^Reaver 1\./ }).click()
  const one = page.getByRole('region', { name: 'Reaver 1' })
  await one.getByRole('textbox', { name: 'How much' }).fill('4')
  await one.getByRole('button', { name: 'Hit', exact: true }).click()
  await expect(reavers).toContainText('7 of 8 standing')
})

test('malice is counted, and somebody new joins unseen', async ({ page }) => {
  await startFight(page, 'nine-saints-1', 'Nine feet wide')
  const malice = page.getByRole('region', { name: 'Malice' })
  await expect(malice.getByRole('button', { name: 'Spend one Malice' })).toBeDisabled()
  await malice.getByRole('button', { name: 'One more Malice' }).click()
  await expect(malice.getByRole('status')).toHaveText('1')

  await page.getByRole('combobox', { name: 'Somebody joins the fight' }).selectOption('The Sleeper')
  await expect(page.getByRole('button', { name: /^The Sleeper, opponent, .*hidden from the table/ })).toBeVisible()
  await page.getByRole('region', { name: 'The Sleeper' }).getByRole('button', { name: 'Take off the map' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Take them off' }).click()
  await expect(page.getByRole('button', { name: /^The Sleeper, opponent/ })).toBeHidden()
})
