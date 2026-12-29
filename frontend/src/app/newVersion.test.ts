import { expect, test, vi } from 'vitest'
import { loadSpare } from '@/ui/spareFiles'
import { reloadForNewVersions } from './newVersion'

const missing = () => window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))

test('a missing file reloads the page once, and shows the error when that did not help', () => {
  const reload = vi.fn()
  reloadForNewVersions(reload)

  expect(missing()).toBe(false)
  expect(missing()).toBe(true)
  expect(reload).toHaveBeenCalledTimes(1)
})

test('a missing file the page can do without changes nothing', async () => {
  const reload = vi.fn()
  reloadForNewVersions(reload)
  await loadSpare(() => Promise.resolve(expect(missing()).toBe(true)))
  expect(reload).not.toHaveBeenCalled()
})
