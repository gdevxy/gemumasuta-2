import type { RouteObject } from 'react-router'
import { isPage, PAGES, PUBLIC_PAGES } from './addresses'
import { routes } from './router'

const addressesOf = (route: RouteObject): string[] => [...(route.path ? [route.path] : []), ...(route.children ?? []).flatMap(addressesOf)]

it('knows_every_page_there_is_and_no_other', () => {
  const there = routes.flatMap(addressesOf).filter((address) => address !== '*')
  expect([...PAGES].sort()).toEqual(there.sort())
})

it.each(['/', '/privacy', '/sign-in', '/campaigns/1', '/campaigns/1/', '/sessions/1/scenes/2', '/table/abc'])('knows_%s', (address) => {
  expect(isPage(address)).toBe(true)
})

it.each(['/nothing', '/campaigns', '/campaigns/1/nothing', '/table/', '/privacy.txt', '/sign-in/more', '//'])('does_not_know_%s', (address) => {
  expect(isPage(address)).toBe(false)
})

it('tells_the_public_pages_apart', () => {
  const pages = Object.values(PUBLIC_PAGES)
  expect(new Set(pages.map(({ title }) => title)).size).toBe(pages.length)
  expect(new Set(pages.map(({ description }) => description)).size).toBe(pages.length)
})
