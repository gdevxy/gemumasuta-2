export interface Size {
  width: number
  height: number
}

/** Places on a picture are counted from its top left corner, in thousandths of its width. */
export const ACROSS = 1000

const share = (position: string | undefined) => (position?.endsWith('%') ? Number.parseFloat(position) / 100 : 0.5)

/** Where the page lies on a picture that covers it: the size of one page pixel on the picture, and the picture's place in the page's top left corner. */
export function coverOf(page: Size, picture: Size, objectPosition = '50% 50%') {
  const scale = Math.max(page.width / picture.width, page.height / picture.height)
  const [x, y] = objectPosition.split(' ')
  const step = ACROSS / (picture.width * scale)
  return {
    step,
    left: (picture.width * scale - page.width) * share(x) * step,
    top: (picture.height * scale - page.height) * share(y) * step,
  }
}
