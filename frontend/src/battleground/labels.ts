import { SQUARE, centreOf, type Spot, type Standing } from './geometry'

export interface Label { text: string; at: Spot }
interface Box { left: number; top: number; right: number; bottom: number }

const LETTER_WIDTH = 0.5
const radiusOf = ({ space = 1 }: Standing) => (space * SQUARE) / 2
const GAP = 3

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))

const boxOf = (text: string, at: Spot, size: number): Box => {
  const half = (text.length * size * LETTER_WIDTH) / 2
  return { left: at.x - half, right: at.x + half, top: at.y - size * 0.8, bottom: at.y + size * 0.2 }
}

const tokenBox = (spot: Standing): Box => {
  const radius = radiusOf(spot)
  const { x, y } = centreOf(spot)
  return { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius }
}

const places = (spot: Standing, size: number): Spot[] => {
  const radius = radiusOf(spot)
  const { x, y } = centreOf(spot)
  const below = y + radius + GAP + size * 0.8
  const above = y - radius - GAP - size * 0.2
  return [{ x, y: below }, { x, y: above }, { x, y: below + size }, { x, y: above - size }]
}

const pushedInside = (text: string, at: Spot, size: number, width: number): Spot => {
  const half = Math.min((text.length * size * LETTER_WIDTH) / 2, width / 2)
  return { x: Math.max(half, Math.min(width - half, at.x)), y: at.y }
}

const NUMBERED = /\s\d{1,2}(, out)?$/

/**
 * Puts each name next to its token where it covers the least: below, above, then one line further.
 * A numbered one is left out where it would cover something, because its token carries the number, or a cross, as well.
 */
export const placeLabels = (
  named: (Standing & { id: string; text: string })[], size: number, map: { width: number; height: number },
): Map<string, Label> => {
  const taken = named.map(tokenBox)
  const placed = new Map<string, Label>()
  const height = map.height * SQUARE
  for (const token of [...named].sort((a, b) => Number(NUMBERED.test(a.text)) - Number(NUMBERED.test(b.text)))) {
    const own = tokenBox(token)
    const options = places(token, size).map((place, order) => {
      const at = pushedInside(token.text, place, size, map.width * SQUARE)
      const box = boxOf(token.text, at, size)
      const outside = Math.max(0, -box.top) + Math.max(0, box.bottom - height)
      const covered = taken.reduce((sum, other) => sum + overlap(box, other), 0) - overlap(box, own)
      return { at, box, covered, cost: covered + outside * 1000 + order }
    })
    const best = options.reduce((least, option) => (option.cost < least.cost ? option : least))
    if (best.covered > 0 && NUMBERED.test(token.text)) continue
    taken.push(best.box)
    placed.set(token.id, { text: token.text, at: best.at })
  }
  return placed
}

/** At a desk, where a wide map is drawn smaller. */
export const labelSizeForDesk = ({ width }: { width: number }) => Math.round(Math.max(21, Math.min(30, width * 0.84)))

/** Names stay readable from the sofa, however large the map is. Sizes are for a 1920 by 1080 screen. */
export const labelSizeForTable = ({ width, height }: { width: number; height: number }) => {
  const unitsPerPixel = Math.max((width * SQUARE) / 1880, (height * SQUARE) / 930)
  return Math.round(Math.max(22, Math.min(50, 34 * unitsPerPixel)))
}
