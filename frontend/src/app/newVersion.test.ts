import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { loadSpare } from '@/ui/spareFiles'
import { reloadForNewVersions } from './newVersion'

const missing = (payload = new Error('Gone')) => window.dispatchEvent(Object.assign(new Event('vite:preloadError', { cancelable: true }), { payload }))
/** As the bundler does it: it tells the page first, and then whoever asked for the file. */
const askInVain = async () => {
  const gone = new Error('Gone')
  await Promise.resolve()
  if (missing(gone)) throw gone
}

let stop = () => {}
const watch = () => {
  const reload = vi.fn()
  stop = reloadForNewVersions(reload)
  return reload
}

beforeEach(() => sessionStorage.clear())
afterEach(() => {
  stop()
  vi.useRealTimers()
})

test('a missing file reloads the page once, and shows the error when that did not help', () => {
  const reload = watch()
  expect(missing()).toBe(false)
  expect(missing()).toBe(true)
  expect(reload).toHaveBeenCalledTimes(1)
})

test('a missing file the page can do without changes nothing', async () => {
  vi.useFakeTimers()
  const reload = watch()
  await expect(loadSpare(askInVain)).rejects.toThrow('Gone')
  await vi.runAllTimersAsync()
  expect(reload).not.toHaveBeenCalled()
})

test('a file the page needs reloads it, also while it waits for one it can do without', async () => {
  vi.useFakeTimers()
  const reload = watch()
  void loadSpare(() => new Promise(() => {}))
  await expect(askInVain()).rejects.toThrow('Gone')
  await vi.runAllTimersAsync()
  expect(reload).toHaveBeenCalledTimes(1)
})

test('of two files that are missing at once, the one the page needs reloads it', async () => {
  vi.useFakeTimers()
  const reload = watch()
  await Promise.allSettled([loadSpare(askInVain), askInVain()])
  await vi.runAllTimersAsync()
  expect(reload).toHaveBeenCalledTimes(1)
})
