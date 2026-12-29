import { between, type Chance, chanceOf } from './chance'

interface Tone { light: string; middle: string; dark: string }

const TONES: readonly [Tone, ...Tone[]] = [
  { light: '#d2bc95', middle: '#6b5334', dark: '#1a110a' },
  { light: '#c8c0ae', middle: '#57534a', dark: '#131210' },
  { light: '#cfac84', middle: '#66452c', dark: '#1a0f09' },
  { light: '#bcbba4', middle: '#4b4d42', dark: '#10110e' },
]

/** What the plate caught. None of them says who it was: nothing here may contradict what a story tells. */
const EXPOSURES = ['CHEEK', 'TURNED', 'MOVED', 'LOST', 'HAND'] as const
export type Exposure = (typeof EXPOSURES)[number]

const round = (value: number) => Math.round(value * 10) / 10
const oneOf = <T,>(chance: Chance, options: readonly [T, ...T[]]) => options[Math.floor(chance() * options.length)] ?? options[0]

/** A long jaw below a round skull, drawn around 0 0. */
const headOf = (wide: number, high: number) =>
  `M0 ${round(-high)}C${round(wide * 0.75)} ${round(-high)} ${round(wide)} ${round(-high * 0.55)} ${round(wide)} ${round(-high * 0.1)}C${round(wide)} ${round(high * 0.45)} ${round(wide * 0.5)} ${round(high)} 0 ${round(high)}C${round(-wide * 0.5)} ${round(high)} ${round(-wide)} ${round(high * 0.45)} ${round(-wide)} ${round(-high * 0.1)}C${round(-wide)} ${round(-high * 0.55)} ${round(-wide * 0.75)} ${round(-high)} 0 ${round(-high)}Z`

const shouldersOf = (chance: Chance, x: number, chin: number) => {
  const [left, right] = [between(chance, 30, 46), between(chance, 30, 46)]
  const [leftFalls, rightFalls] = [between(chance, 14, 26), between(chance, 14, 26)]
  return `M${round(x - left)} 150C${round(x - left)} ${round(chin + leftFalls)} ${round(x - left * 0.75)} ${round(chin + leftFalls * 0.6)} ${round(x - 11)} ${round(chin + 7)}Q${round(x - 7)} ${round(chin + 4)} ${round(x - 6)} ${round(chin - 5)}H${round(x + 6)}Q${round(x + 7)} ${round(chin + 4)} ${round(x + 11)} ${round(chin + 7)}C${round(x + right * 0.75)} ${round(chin + rightFalls * 0.6)} ${round(x + right)} ${round(chin + rightFalls)} ${round(x + right)} 150Z`
}

/** A hand laid over the coat, seen from its back: four fingers, close together, that come out of a sleeve. */
const handOf = (x: number, y: number, side: number) => {
  const spot = (across: number, down: number) => `${round(x + side * across)} ${round(y + down)}`
  const fingers = [{ tip: -5, down: 6 }, { tip: -8, down: 10 }, { tip: -7.5, down: 14 }, { tip: -4, down: 17.6 }]
  return {
    back: `M${spot(3, 5)}C${spot(9, 3)} ${spot(16, 8)} ${spot(21, 15)}L${spot(16, 25)}C${spot(11, 23)} ${spot(6, 21)} ${spot(3, 19)}Z`,
    fingers: fingers.map(({ tip, down }, finger) => `M${spot(6, 8 + finger * 3.4)}Q${spot(1, down - 0.6)} ${spot(tip, down + 0.6)}`).join(''),
  }
}

/** Who sat for the plate of somebody with this name: always the same stranger, and hardly anything of them. */
export function sitterOf(name: string) {
  const chance = chanceOf(`glass ${name}`)
  const tone = oneOf(chance, TONES)
  const exposure = oneOf(chance, EXPOSURES)
  const side = chance() < 0.5 ? -1 : 1
  const head = { x: between(chance, 43, 57), y: between(chance, 40, 47), wide: between(chance, 12.5, 14.5), high: between(chance, 18, 20) }
  const tilt = between(chance, 3, 13) * (chance() < 0.5 ? -1 : 1)
  const away = between(chance, 9, 15) * side
  const chin = head.y + head.high
  return {
    tone, exposure, side, head, tilt,
    near: between(chance, 1, 1.35),
    light: { high: between(chance, 0.25, 0.7), reach: between(chance, 0.7, 1.15) },
    skull: headOf(head.wide, head.high),
    seen: exposure === 'MOVED'
      ? [{ by: 0, strength: 0.55 }, { by: away * 0.45, strength: 0.4 }, { by: away, strength: 0.5 }]
      : [{ by: 0, strength: { CHEEK: 1, TURNED: 1, LOST: 0.55, HAND: 0.4 }[exposure] }],
    shoulders: shouldersOf(chance, head.x, chin),
    collar: `M${round(head.x + side * 6)} ${round(chin + 1)}Q${round(head.x + side * 3)} ${round(chin + 9)} ${round(head.x - side * 2)} ${round(chin + 12)}`,
    hand: handOf(head.x, chin + 7, side),
    seed: Math.floor(chance() * 900),
    blemish: { x: between(chance, 8, 92), y: between(chance, 6, 60), size: between(chance, 5, 12) },
    scratch: { from: between(chance, 10, 90), top: between(chance, 4, 40), long: between(chance, 10, 26), lean: between(chance, -3, 3) },
  }
}
