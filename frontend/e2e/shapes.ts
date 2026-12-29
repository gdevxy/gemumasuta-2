import type { Locator } from '@playwright/test'

export interface Outlines { width: number; height: number; steps: number[] }

/** How much the grey changes from every pixel to the next. Words that are read out are left out, because they say the same with every shape. */
export async function outlinesOf(area: Locator): Promise<Outlines> {
  const words = await area.evaluate((element) => {
    const { left, top } = element.getBoundingClientRect()
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, (node) => (node.parentElement?.closest('[aria-hidden="true"]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT))
    const found: { x: number; y: number; width: number; height: number }[] = []
    while (walker.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(walker.currentNode)
      for (const { x, y, width, height } of range.getClientRects()) found.push({ x: x - left, y: y - top, width, height })
    }
    return found
  })
  const shot = (await area.screenshot({ animations: 'disabled', scale: 'css' })).toString('base64')
  return area.page().evaluate(async ([png, hidden]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob())
    const { width, height } = image
    const brush = new OffscreenCanvas(width, height).getContext('2d')
    if (!brush) throw new Error('Nothing to measure with')
    brush.drawImage(image, 0, 0)
    const { data } = brush.getImageData(0, 0, width, height)
    const grey = Array.from({ length: width * height }, (_, at) => 0.2126 * (data[at * 4] ?? 0) + 0.7152 * (data[at * 4 + 1] ?? 0) + 0.0722 * (data[at * 4 + 2] ?? 0))
    const isWord = (x: number, y: number) => hidden.some((word) => x >= word.x - 3 && x <= word.x + word.width + 3 && y >= word.y - 3 && y <= word.y + word.height + 3)
    const steps = grey.map((here, at) => {
      const [x, y] = [at % width, Math.floor(at / width)]
      if (isWord(x, y)) return 0
      const right = x + 1 < width ? grey[at + 1] ?? here : here
      const below = y + 1 < height ? grey[at + width] ?? here : here
      return Math.max(Math.abs(here - right), Math.abs(here - below))
    })
    return { width, height, steps }
  }, [shot, words] as const)
}

/** A line people see at a glance, and one that is as good as not there. */
const CLEAR = 40
const NONE = 6
const NEAR = [-2, -1, 0, 1, 2]

const onlyIn = (one: Outlines, other: Outlines) => one.steps.filter((step, at) => {
  if (step < CLEAR) return false
  const [x, y] = [at % one.width, Math.floor(at / one.width)]
  return NEAR.every((down) => NEAR.every((right) => (other.steps[(y + down) * other.width + x + right] ?? 0) < NONE))
}).length

/** How many pixels of clear lines only one of them has. The same shape in another colour has its lines in the same places. */
export const differenceInShape = (one: Outlines, other: Outlines) => onlyIn(one, other) + onlyIn(other, one)
