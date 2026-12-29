import { between, type Chance, chanceOf } from './chance'

interface Tone { light: string; middle: string; dark: string }

const TONES: readonly [Tone, ...Tone[]] = [
  { light: '#c9b189', middle: '#6b5334', dark: '#1a110a' },
  { light: '#bdb39e', middle: '#5b5447', dark: '#14120f' },
  { light: '#c9a277', middle: '#6e472a', dark: '#1c0f08' },
  { light: '#b5ac88', middle: '#545038', dark: '#13120b' },
]

const round = (value: number) => Math.round(value * 10) / 10
const oneOf = <T,>(chance: Chance, options: readonly [T, ...T[]]) => options[Math.floor(chance() * options.length)] ?? options[0]
const dot = (x: number, y: number, wide: number, high: number) =>
  `M${round(x - wide)} ${round(y)}a${wide} ${high} 0 1 0 ${wide * 2} 0a${wide} ${high} 0 1 0 ${-wide * 2} 0Z`

interface Head { y: number; wide: number; high: number }

type Hair = (head: Head, side: number) => { behind?: string; above: string }
type Linen = (top: number, side: number) => string

/** Hair says nothing about who it is, only that it is not the one next to them. */
const HAIR: readonly [Hair, ...Hair[]] = [
  ({ y, wide, high }) => ({
    above: `M${round(49 - wide)} ${round(y - 2)}C${round(47 - wide)} ${round(y - high * 1.5)} ${round(53 + wide)} ${round(y - high * 1.5)} ${round(51 + wide)} ${round(y - 2)}C${round(48 + wide)} ${round(y - high * 0.75)} ${round(52 - wide)} ${round(y - high * 0.75)} ${round(49 - wide)} ${round(y - 2)}Z`,
  }),
  ({ y, wide, high }, side) => ({
    behind: dot(50, y - 1, round(wide + 3), round(high + 2)),
    above: `M${round(50 - side * (wide + 2))} ${round(y + 2)}C${round(50 - side * (wide + 5))} ${round(y - high * 1.45)} ${round(50 + side * wide)} ${round(y - high * 1.6)} ${round(50 + side * (wide + 1.5))} ${round(y - 3)}C${round(50 + side * wide * 0.6)} ${round(y - high * 0.9)} ${round(50 - side * wide * 0.1)} ${round(y - high * 0.45)} ${round(50 - side * (wide + 2))} ${round(y + 2)}Z`,
  }),
  ({ y, wide, high }) => ({
    behind: `M${round(44 - wide)} ${round(y + high * 1.9)}C${round(39 - wide)} ${round(y)} ${round(44 - wide)} ${round(y - high * 1.5)} 50 ${round(y - high * 1.35)}C${round(56 + wide)} ${round(y - high * 1.5)} ${round(61 + wide)} ${round(y)} ${round(56 + wide)} ${round(y + high * 1.9)}Z`,
    above: `M50 ${round(y - high * 1.25)}C${round(45 - wide)} ${round(y - high * 1.2)} ${round(46 - wide)} ${round(y)} ${round(48 - wide)} ${round(y + high * 0.7)}C${round(52 - wide)} ${round(y - high * 0.3)} 46 ${round(y - high * 0.7)} 50 ${round(y - high * 0.95)}C54 ${round(y - high * 0.7)} ${round(48 + wide)} ${round(y - high * 0.3)} ${round(52 + wide)} ${round(y + high * 0.7)}C${round(54 + wide)} ${round(y)} ${round(55 + wide)} ${round(y - high * 1.2)} 50 ${round(y - high * 1.25)}Z`,
  }),
  ({ y, wide, high }, side) => ({
    behind: `${dot(50, y - 2, round(wide + 2.5), round(high + 1.5))}${dot(50 - side * 4, y - high * 1.3, 7, 6)}`,
    above: `M${round(48.5 - wide)} ${round(y - 1)}C${round(48 - wide)} ${round(y - high * 1.35)} ${round(52 + wide)} ${round(y - high * 1.35)} ${round(51.5 + wide)} ${round(y - 1)}C${round(49 + wide)} ${round(y - high * 0.6)} ${round(54 - side * 6)} ${round(y - high * 0.92)} 50 ${round(y - high * 0.9)}C${round(46 - side * 6)} ${round(y - high * 0.92)} ${round(51 - wide)} ${round(y - high * 0.6)} ${round(48.5 - wide)} ${round(y - 1)}Z`,
  }),
  ({ y, wide, high }) => ({
    behind: `M${round(47 - wide)} ${round(y - high * 0.72)}h${round(wide * 2 + 6)}v-4l-5 -15h${round(-wide * 2 + 4)}l-5 15z`,
    above: `M${round(41 - wide)} ${round(y - high * 0.74)}Q50 ${round(y - high * 0.42)} ${round(59 + wide)} ${round(y - high * 0.74)}Q50 ${round(y - high * 0.98)} ${round(41 - wide)} ${round(y - high * 0.74)}Z`,
  }),
]

const LINEN: readonly [Linen, ...Linen[]] = [
  (top) => `M43 ${round(top)}l7 9l7 -9l3 4l-10 13l-10 -13z`,
  (top) => `M43.5 ${round(top - 4)}Q50 ${round(top)} 56.5 ${round(top - 4)}l.6 6Q50 ${round(top + 6)} 42.9 ${round(top + 2)}Z`,
  (top) => `M45 ${round(top)}l5 3l5 -3l3.5 34h-17z`,
  (top) => dot(50, top + 6, 2.2, 2.4),
  (top, side) => `M${round(50 - side * 7)} ${round(top)}L${round(50 + side * 5)} ${round(top + 26)}l${round(side * 4)} -2L${round(50 - side * 3)} ${round(top - 1)}Z`,
]

/** Who sat for the plate of somebody with this name: always the same stranger. */
export function sitterOf(name: string) {
  const chance = chanceOf(name)
  const tone = oneOf(chance, TONES)
  const side = chance() < 0.5 ? -1 : 1
  const head: Head = { y: between(chance, 37, 42), wide: between(chance, 10, 13), high: between(chance, 14.5, 17.5) }
  const turned = between(chance, -4, 4)
  const near = between(chance, 0.94, 1.2)
  const tilt = between(chance, -6, 6)
  const moved = between(chance, 2, 7) * side
  const broad = between(chance, 26, 38)
  const slope = between(chance, 6, 15)
  const top = head.y + head.high + 4
  const x = 50 + turned
  const { y, wide, high } = head
  return {
    tone, side, head, near, tilt, moved,
    face: [
      dot(x - wide * 0.42, y - 1, 3, 1.9), dot(x + wide * 0.42, y - 1, 3, 1.9),
      `M${round(x)} ${round(y)}l${round(-side * 2.4)} 5.6h${round(side * 2.4)}z`,
      `M${round(x - 3.2)} ${round(y + high * 0.55)}h6.4v1.5h-6.4z`,
    ].join(''),
    hair: oneOf(chance, HAIR)(head, side),
    clothes: {
      cloth: `M${round(50 - broad)} 140C${round(50 - broad)} ${round(top + slope + 8)} 36 ${round(top + slope / 2)} 43 ${round(top)}H57C64 ${round(top + slope / 2)} ${round(50 + broad)} ${round(top + slope + 8)} ${round(50 + broad)} 140Z`,
      linen: oneOf(chance, LINEN)(top, side),
    },
    scratches: Array.from({ length: 3 }, () => ({ from: between(chance, 6, 94), top: between(chance, 4, 60), long: between(chance, 12, 50), lean: between(chance, -5, 5) })),
  }
}
