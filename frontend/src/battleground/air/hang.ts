import type { AirLayer } from './layer'
import { type AirScene, isEmpty } from './scene'

const PICTURES_A_SECOND = 30
const MOST_DOTS = 1_600_000
/** A picture for those who want nothing to move, with everything well on its way. */
const HELD_STILL = 47
/** The clock starts again before its numbers get too long for the graphics chip. */
const AN_HOUR = 3_600
/** Graphics chips sometimes drop everything, for example when a computer wakes up. */
const COME_BACK = 1_000

/** Keeps one layer above a map for as long as the map is there, and moves it while somebody can see it. Without one the map is simply calm. */
export const hang = (room: HTMLElement, make: () => AirLayer) => {
  let layer: AirLayer | null = null
  let scene: AirScene | null = null
  let again: ReturnType<typeof setTimeout> | undefined
  let [frame, last, isInView] = [0, 0, true]
  const stillness = matchMedia('(prefers-reduced-motion: reduce)')

  const draw = (now: number) => layer?.draw(stillness.matches ? HELD_STILL : (now / 1000) % AN_HOUR)
  const move = (now: number) => {
    frame = requestAnimationFrame(move)
    if (now - last < 1000 / PICTURES_A_SECOND - 4) return
    last = now
    draw(now)
  }
  const look = () => {
    cancelAnimationFrame(frame)
    if (!layer || !scene || document.hidden || !isInView) return
    if (stillness.matches || isEmpty(scene)) draw(performance.now())
    else frame = requestAnimationFrame(move)
  }
  const measure = () => {
    if (!layer) return
    const [wide, high] = [room.clientWidth, room.clientHeight]
    const dots = Math.min(window.devicePixelRatio, 1.5, Math.sqrt(MOST_DOTS / Math.max(1, wide * high)))
    const [width, height] = [Math.max(1, Math.round(wide * dots)), Math.max(1, Math.round(high * dots))]
    if (layer.canvas.width === width && layer.canvas.height === height) return
    Object.assign(layer.canvas, { width, height })
    draw(performance.now())
  }

  const drop = () => {
    layer?.canvas.removeEventListener('webglcontextlost', lost)
    layer?.dispose()
    layer = null
    cancelAnimationFrame(frame)
  }
  const lost = () => {
    drop()
    again = setTimeout(() => { again = undefined; start() }, COME_BACK)
  }
  const start = () => {
    if (layer || again !== undefined || !scene || isEmpty(scene)) return
    try {
      layer = make()
    } catch {
      return
    }
    layer.canvas.addEventListener('webglcontextlost', lost)
    layer.show(scene)
    room.append(layer.canvas)
    measure()
    look()
  }

  const [size, view] = [new ResizeObserver(measure), new IntersectionObserver(([seen]) => { isInView = seen?.isIntersecting ?? true; look() })]
  size.observe(room)
  view.observe(room)
  document.addEventListener('visibilitychange', look)
  stillness.addEventListener('change', look)

  return {
    show(next: AirScene) {
      scene = next
      if (!layer) return start()
      layer.show(scene)
      look()
    },
    takeDown() {
      clearTimeout(again)
      size.disconnect()
      view.disconnect()
      document.removeEventListener('visibilitychange', look)
      stillness.removeEventListener('change', look)
      drop()
    },
  }
}
