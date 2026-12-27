import type { Size } from './cover'

/** How many pixels to work out for each pixel of the page, so that a large screen costs no more than a small one. */
export const pixelsFor = ({ width, height }: Size, devicePixels: number, enough: number) =>
  Math.min(1, devicePixels, Math.sqrt(enough / Math.max(width * height, 1)))

/** Tells when a chip has been late for so long that it needs less to do. */
export function patience(framesPerSecond: number) {
  let late = 0
  return (passed: number) => {
    late = Math.max(0, late + (passed > 1600 / framesPerSecond ? 1 : -1))
    if (late < 45) return false
    late = 0
    return true
  }
}

const inSight = (element: Element) => {
  const { top, bottom, width } = element.getBoundingClientRect()
  return width > 0 && bottom > 0 && top < window.innerHeight
}

/** A drawer or a question hides the place, and a painted map in sight brings its own weather. */
export const isCovered = (page: ParentNode, own?: Element) =>
  page.querySelector('[role="dialog"]') !== null || [...page.querySelectorAll('canvas')].some((canvas) => canvas !== own && inSight(canvas))
