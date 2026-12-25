import { expect, test, vi } from 'vitest'
import { reloadForNewVersions } from './newVersion'

test('a missing file reloads the page once, and shows the error when that did not help', () => {
  const reload = vi.fn()
  reloadForNewVersions(reload)
  const missing = () => window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))

  expect(missing()).toBe(false)
  expect(missing()).toBe(true)
  expect(reload).toHaveBeenCalledTimes(1)
})
