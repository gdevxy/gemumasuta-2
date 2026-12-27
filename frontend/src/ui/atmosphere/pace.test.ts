import { isCovered, patience, pixelsFor } from './pace'

const page = (html: string) => {
  const root = document.createElement('div')
  root.innerHTML = html
  return root
}

it('works out no more for a large screen than for a small one', () => {
  expect(pixelsFor({ width: 390, height: 844 }, 3, 750_000)).toBe(1)
  for (const [width, height] of [[1440, 900], [2560, 1300], [3840, 2160]] as const) {
    const each = pixelsFor({ width, height }, 2, 750_000)
    expect(width * each * height * each).toBeCloseTo(750_000, 0)
  }
})

it('rests behind a drawer or a question', () => {
  expect(isCovered(page('<main></main>'))).toBe(false)
  expect(isCovered(page('<main></main><div role="dialog"></div>'))).toBe(true)
})

it('leaves the page to a painted map in sight, but not to itself', () => {
  const root = page('<canvas></canvas><canvas></canvas>')
  const [own, map] = root.querySelectorAll('canvas')
  const mapAt = (top: number) => { if (map) map.getBoundingClientRect = () => new DOMRect(0, top, 800, 600) }
  if (own) own.getBoundingClientRect = () => new DOMRect(0, 0, 1024, 768)
  mapAt(200)
  expect(isCovered(root, own)).toBe(true)
  mapAt(3000)
  expect(isCovered(root, own)).toBe(false)
})

it('asks for less only when a chip stays late', () => {
  const isTooMuch = patience(30)
  const wasTooMuch = (gaps: number[]) => gaps.map(isTooMuch).some(Boolean)
  expect(wasTooMuch(Array.from({ length: 300 }, (_, frame) => (frame % 3 === 0 ? 400 : 33)))).toBe(false)
  expect(wasTooMuch(Array.from({ length: 60 }, () => 80))).toBe(true)
})
