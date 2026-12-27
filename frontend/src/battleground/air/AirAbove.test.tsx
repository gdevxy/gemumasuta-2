import { act, render } from '@testing-library/react'
import { StrictMode } from 'react'
import type { BattleMap } from '@/api/contract'
import { piece } from '@/test/data/piece'
import { AirAbove } from './AirAbove'
import { sceneOf } from './scene'
import { airOf } from './weather'

const { layers, FakeLayer } = vi.hoisted(() => {
  const layers: InstanceType<typeof FakeLayer>[] = []
  /** Like a browser: a surface that is given back on purpose says so a moment later as well. */
  class FakeLayer {
    readonly canvas = document.createElement('canvas')
    readonly shown: { specks: unknown[] }[] = []
    isLost = false
    drawn = 0
    constructor() { layers.push(this) }
    show(scene: { specks: unknown[] }) { this.shown.push(scene) }
    draw() { this.drawn++ }
    lose() {
      if (this.isLost) return
      this.isLost = true
      setTimeout(() => this.canvas.dispatchEvent(new Event('webglcontextlost')))
    }
    dispose() { this.canvas.remove(); this.lose() }
  }
  return { layers, FakeLayer }
})
vi.mock('./layer', () => ({ AirLayer: FakeLayer }))

const campfire = (x: number): BattleMap => ({ width: 20, height: 12, ground: 'GRASS', pictureId: null, rooms: [], pieces: [piece('LIGHT', x, 4, 1, 1, { thing: 'FIRE' })] })
const indoors: BattleMap = { ...campfire(0), ground: 'WOOD', pieces: [] }
const above = (map: BattleMap) => <AirAbove map={map} era="fantastic" players={false} pictured={false} />
const alive = () => layers.filter(({ isLost }) => !isLost)
const pass = (time: number) => act(() => vi.advanceTimersByTime(time))
const drawnIn = (time: number) => {
  const all = () => layers.reduce((sum, { drawn }) => sum + drawn, 0)
  const before = all()
  pass(time)
  return all() - before
}

beforeEach(() => {
  layers.length = 0
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  class Watch { observe() {} disconnect() {} }
  vi.stubGlobal('ResizeObserver', Watch)
  vi.stubGlobal('IntersectionObserver', Watch)
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('is gone for good when the map is', () => {
  const { unmount } = render(above(campfire(3)))
  expect(drawnIn(1_000)).toBeGreaterThan(10)
  unmount()
  pass(10_000)
  expect(layers).toHaveLength(1)
  expect(alive()).toEqual([])
  expect(drawnIn(5_000)).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
})

it('stays the same layer while things on the map move', () => {
  const { rerender, container } = render(above(campfire(0)))
  for (let x = 1; x < 20; x++) rerender(above(campfire(x)))
  pass(10_000)
  expect(layers).toHaveLength(1)
  expect(layers[0]?.shown).toHaveLength(20)
  expect(container.querySelectorAll('canvas')).toHaveLength(1)
  expect(drawnIn(1_000)).toBeLessThanOrEqual(60)
})

it('comes back with the map of now when the computer dropped it', () => {
  const { rerender, unmount, container } = render(above(campfire(3)))
  layers[0]?.lose()
  pass(500)
  rerender(above(campfire(9)))
  expect(layers).toHaveLength(1)
  pass(5_000)
  expect(layers).toHaveLength(2)
  expect(alive()).toHaveLength(1)
  expect(layers[1]?.shown.map(({ specks }) => specks)).toEqual([sceneOf(campfire(9), airOf(campfire(9), 'fantastic'), false).specks])
  expect(container.querySelectorAll('canvas')).toHaveLength(1)
  unmount()
  pass(10_000)
  expect(alive()).toEqual([])
})

it('does not come back when the map left in the meantime', () => {
  const { unmount } = render(above(campfire(3)))
  layers[0]?.lose()
  pass(500)
  unmount()
  pass(10_000)
  expect(layers).toHaveLength(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('leaves one layer when a page is set up twice', () => {
  const { unmount } = render(<StrictMode>{above(campfire(3))}</StrictMode>)
  pass(10_000)
  expect(alive()).toHaveLength(1)
  unmount()
  pass(10_000)
  expect(alive()).toEqual([])
})

it('takes no drawing surface before there is something in the air, and rests when there is nothing left', () => {
  const { rerender } = render(<AirAbove map={indoors} era="modern" players={false} pictured />)
  pass(1_000)
  expect(layers).toHaveLength(0)
  rerender(<AirAbove map={campfire(3)} era="modern" players={false} pictured />)
  expect(drawnIn(1_000)).toBeGreaterThan(10)
  rerender(<AirAbove map={indoors} era="modern" players={false} pictured />)
  pass(100)
  expect(layers).toHaveLength(1)
  expect(drawnIn(1_000)).toBe(0)
})
