import { expect, test, type Locator } from '@playwright/test'
import { choose, startHedgeFight, useHedgeStory } from './hedges'
import { expectComfortableTargets, expectNoSidewaysScroll, picture, SIZES } from './helpers'

const track = (person: Locator, name: string) => person.getByRole('group', { name, exact: true })
const strike = (group: Locator, name: RegExp) => group.getByRole('button', { name })

for (const { name: size, ...viewport } of SIZES) {
  test(`two kinds of damage fit a ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const { server } = await useHedgeStory(page)
    await startHedgeFight(page)
    const moss = await choose(page, 'Old Moss')
    const skin = track(moss, 'Skin')
    await expect(skin).toContainText('8 of 8 empty')
    await expectNoSidewaysScroll(page)
    await expectComfortableTargets(page)
    await skin.evaluate((element) => { element.scrollIntoView({ block: 'center' }) })
    await picture(page, `two-kinds-before-${size}`, false)
    await skin.getByRole('textbox', { name: 'How much' }).fill('5')
    await picture(page, `two-kinds-about-to-${size}`, false)
    await strike(skin, /^Bruises/).click()
    await strike(skin, /^Wounds/).click()
    await expect(skin.getByRole('listitem')).toHaveText(['1 Wounds', '3 Bruises'])
    await expect.poll(() => [...server.battles.values()][0]?.combatants.find(({ name }) => name === 'Old Moss')).toMatchObject({ damage: { skin: 4 }, grave: { skin: 1 } })
    await expectNoSidewaysScroll(page)
    await picture(page, `two-kinds-after-${size}`, false)
  })
}

test('one press deals the usual blow, and somebody falls only when every box is of the graver kind', async ({ page }) => {
  const { server } = await useHedgeStory(page)
  await startHedgeFight(page)
  const ivy = await choose(page, 'Ivy Thorne')
  const skin = track(ivy, 'Skin')
  const turns = page.getByRole('region', { name: 'Turns' })
  const inTurns = turns.getByRole('button', { name: /^Ivy Thorne/ })

  await strike(skin, /^Bruises marks 1 box$/).click()
  await expect(skin.getByRole('listitem')).toHaveText(['0 Wounds', '1 Bruises'])
  expect(server.requests.at(-1)).toMatchObject({ path: expect.stringMatching(/\/hurt$/), body: { track: 'skin', blows: [{ amount: 1 }] } })

  await skin.getByRole('textbox', { name: 'How much' }).fill('8')
  await expect(strike(skin, /^Bruises/)).toHaveAccessibleName('Bruises marks 4 boxes')
  await page.keyboard.press('Enter')
  await expect(skin.getByRole('listitem')).toHaveText(['0 Wounds', '5 Bruises'])
  await expect(inTurns).toContainText('badly hurt', { ignoreCase: true })
  expect((server.requests.at(-1)?.body as { blows: { amount: number }[] }).blows[0]?.amount).toBe(8)

  await skin.getByRole('textbox', { name: 'How much' }).fill('9')
  await expect(strike(skin, /^Bruises/)).toHaveAccessibleName('Bruises turns 5 boxes, and they are out')
  await strike(skin, /^Wounds/).click()
  await expect(skin.getByRole('listitem')).toHaveText(['5 Wounds', '0 Bruises'])
  await expect(inTurns).toContainText('Out')
  await expect(strike(skin, /^Wounds/)).toHaveAccessibleName('Wounds nothing left to mark')

  await strike(skin, /^Heal Wounds empties 1 box$/).click()
  await expect(skin.getByRole('listitem')).toHaveText(['4 Wounds', '0 Bruises'])
  await expect(page.getByRole('button', { name: /^Undo/ })).toBeEnabled()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(skin.getByRole('listitem')).toHaveText(['5 Wounds', '0 Bruises'])
})

test('what somebody spends counts in full and puts nobody out', async ({ page }) => {
  const { server } = await useHedgeStory(page)
  await startHedgeFight(page)
  const ivy = await choose(page, 'Ivy Thorne')
  const nerve = track(ivy, 'Nerve')
  const spend = nerve.getByRole('button', { name: /^Spend 1 Nerve/ })
  for (const [wounds, bruises] of [[0, 1], [0, 2], [0, 3], [1, 2], [2, 1], [3, 0]]) {
    await spend.click()
    await expect(nerve.getByRole('listitem')).toHaveText([`${wounds} Wounds`, `${bruises} Bruises`])
  }
  expect(server.requests.at(-1)?.body).toMatchObject({ track: 'nerve', blows: [{ amount: 1 }], spent: true })
  await expect(spend).toHaveAccessibleName('Spend 1 Nerve nothing left to mark')
  await expect(page.getByRole('region', { name: 'Turns' }).getByRole('button', { name: /^Ivy Thorne/ })).toContainText('Unhurt')
  await expect(track(ivy, 'Skin').getByRole('button', { name: /^Spend/ })).toHaveCount(0)
})

test('others are hit as well, and what will happen is added up', async ({ page }) => {
  const { server } = await useHedgeStory(page)
  await startHedgeFight(page)
  const ivy = await choose(page, 'Ivy Thorne')
  const skin = track(ivy, 'Skin')
  await skin.getByRole('textbox', { name: 'How much' }).fill('6')
  await skin.getByText('Others as well').click()
  await skin.getByRole('group', { name: 'Old Moss' }).getByRole('button', { name: 'Half' }).click()
  await expect(strike(skin, /^Bruises/)).toHaveAccessibleName('Bruises marks 5 boxes, on 2 people')
  await strike(skin, /^Wounds marks 8 boxes, on 2 people$/).click()
  await expect(skin.getByRole('listitem').filter({ hasText: 'Wounds' })).toHaveText('5 Wounds')
  expect(server.requests.at(-1)?.body).toMatchObject({ grave: true, blows: [{ amount: 6 }, { amount: 3 }] })
  await expect(skin.getByText('Others as well')).toBeVisible()
  const moss = await choose(page, 'Old Moss')
  await expect(track(moss, 'Skin').getByRole('listitem')).toHaveText(['3 Wounds', '0 Bruises'])
})

test('people with more boxes than the others are counted by their own', async ({ page }) => {
  await useHedgeStory(page)
  await startHedgeFight(page)
  await page.getByRole('button', { name: 'Spray', exact: true }).click()
  const area = page.getByRole('region', { name: 'The area' })
  await area.getByRole('textbox', { name: 'How much for everybody inside' }).fill('8')
  await expect(strike(area, /^Wounds/)).toHaveAccessibleName('Wounds marks 13 boxes, on 2 people')
  await area.getByRole('button', { name: 'Put the area away' }).click()

  const skin = track(await choose(page, 'Ivy Thorne'), 'Skin')
  await skin.getByRole('textbox', { name: 'How much' }).fill('8')
  await skin.getByText('Others as well').click()
  await skin.getByRole('group', { name: 'Old Moss' }).getByRole('button', { name: 'All' }).click()
  await strike(skin, /^Wounds marks 13 boxes, on 2 people$/).click()
  await expect(track(await choose(page, 'Old Moss'), 'Skin').getByRole('listitem')).toHaveText(['8 Wounds', '0 Bruises'])
})

for (const { name: size, ...viewport } of SIZES) {
  test(`an area does either kind of damage on a ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const { server } = await useHedgeStory(page)
    await startHedgeFight(page)
    await page.getByRole('button', { name: 'Spray', exact: true }).click()
    const area = page.getByRole('region', { name: 'The area' })
    await expect(area.getByRole('button', { name: /^Ivy Thorne/ })).toBeVisible()
    await area.getByRole('button', { name: /^Old Moss/ }).click()
    await area.getByRole('textbox', { name: 'How much for everybody inside' }).fill('4')
    await expect(area.getByRole('button', { name: /^Bruises/ })).toHaveAccessibleName('Bruises marks 3 boxes, on 2 people')
    await expectNoSidewaysScroll(page)
    await expectComfortableTargets(page)
    await picture(page, `two-kinds-area-${size}`, false)
    await area.getByRole('button', { name: /^Wounds marks 6 boxes, on 2 people/ }).click()
    await expect(area).toBeHidden()
    expect(server.requests.at(-1)?.body).toMatchObject({ track: 'skin', area: true, grave: true })
    const ivy = await choose(page, 'Ivy Thorne')
    await expect(track(ivy, 'Skin').getByRole('listitem')).toHaveText(['4 Wounds', '0 Bruises'])
  })
}

test('a blow the server refuses is taken back, and the amount stays', async ({ page }) => {
  const { server } = await useHedgeStory(page)
  await startHedgeFight(page)
  const skin = track(await choose(page, 'Ivy Thorne'), 'Skin')
  await skin.getByRole('textbox', { name: 'How much' }).fill('4')
  server.fail('POST', /\/hurt$/, 500)
  await strike(skin, /^Bruises/).click()
  await expect(page.getByText(/^Not saved/)).toBeVisible()
  await expect(skin.getByRole('listitem')).toHaveText(['0 Wounds', '0 Bruises'])
  await expect(skin.getByRole('textbox', { name: 'How much' })).toHaveValue('4')
})
