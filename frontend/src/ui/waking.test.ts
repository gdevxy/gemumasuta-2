import { type Sleeper, sleeperFor, wakeNowAndThen } from './waking'

const LENGTHS = { first: 3000, again: 2000 }

const stillness = (matches: boolean) => vi.stubGlobal('matchMedia', () => ({ matches }))
const hide = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  stillness(false)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('a mark', () => {
  const asleep = () => {
    const seen: number[] = []
    return { seen, sleeper: sleeperFor((round) => seen.push(round), LENGTHS) }
  }

  test('wakes for one round, and then rests', () => {
    const { seen, sleeper } = asleep()
    sleeper.wake()
    expect(seen).toEqual([1])
    vi.advanceTimersByTime(LENGTHS.first)
    expect(seen).toEqual([1, 0])
    expect(vi.getTimerCount()).toBe(0)
  })

  test('goes on while somebody points at it, and finishes its round when they leave', () => {
    const { seen, sleeper } = asleep()
    sleeper.keepAwake(true)
    vi.advanceTimersByTime(LENGTHS.first)
    expect(seen).toEqual([1, 2])
    sleeper.keepAwake(false)
    vi.advanceTimersByTime(LENGTHS.again - 1)
    expect(seen).toEqual([1, 2])
    vi.advanceTimersByTime(1)
    expect(seen).toEqual([1, 2, 0])
  })

  test('is not startled when it is woken twice', () => {
    const { seen, sleeper } = asleep()
    sleeper.wake()
    vi.advanceTimersByTime(1000)
    sleeper.wake()
    expect(seen).toEqual([1])
  })

  test('stays still for those who ask for less motion', () => {
    stillness(true)
    const { seen, sleeper } = asleep()
    sleeper.keepAwake(true)
    expect(seen).toEqual([])
  })

  test('sleeps on behind the loading screen', () => {
    document.body.innerHTML = '<div id="landing"></div>'
    const { seen, sleeper } = asleep()
    sleeper.wake()
    expect(seen).toEqual([])
  })

  test('leaves no timer behind when its page is left', () => {
    const { seen, sleeper } = asleep()
    sleeper.keepAwake(true)
    sleeper.stop()
    expect(vi.getTimerCount()).toBe(0)
    expect(seen).toEqual([1])
  })
})

describe('now and then', () => {
  const MINUTE = 60_000
  const mark = (inView = true) => ({ wake: vi.fn<Sleeper['wake']>(), inView: () => inView })

  test('a mark wakes about twice a minute, at irregular times', () => {
    const [random, one] = [vi.spyOn(Math, 'random'), mark()]
    random.mockReturnValueOnce(0).mockReturnValueOnce(1).mockReturnValue(0.5)
    const at: number[] = []
    one.wake.mockImplementation(() => at.push(Date.now()))
    const start = Date.now()
    const leave = wakeNowAndThen(one)
    vi.advanceTimersByTime(10 * MINUTE)
    expect(at.length).toBeGreaterThanOrEqual(18)
    expect(at.length).toBeLessThanOrEqual(22)
    expect((at[0] ?? 0) - start).not.toBe((at[1] ?? 0) - (at[0] ?? 0))
    leave()
  })

  test('one timer serves the whole page, and only the mark in view wakes', () => {
    const [away, here] = [mark(false), mark()]
    const leave = [wakeNowAndThen(away), wakeNowAndThen(here)]
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(MINUTE)
    expect(away.wake).not.toHaveBeenCalled()
    expect(here.wake).toHaveBeenCalled()
    leave.forEach((stop) => stop())
    expect(vi.getTimerCount()).toBe(0)
  })

  test('nothing happens on a page nobody sees', () => {
    const one = mark()
    const leave = wakeNowAndThen(one)
    hide(true)
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(10 * MINUTE)
    expect(one.wake).not.toHaveBeenCalled()
    hide(false)
    vi.advanceTimersByTime(MINUTE)
    expect(one.wake).toHaveBeenCalled()
    leave()
    hide(false)
    expect(vi.getTimerCount()).toBe(0)
  })
})
