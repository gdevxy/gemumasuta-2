import { chance } from '../geometry'

/** Everything is drawn around its own middle, lying along x. The caller turns and places it. */
export interface Shape { long: number; wide: number; seed: number }

export const range = (count: number) => Array.from({ length: Math.max(0, count) }, (_, index) => index)

export const toneOf = (seed: number, tones: number) => Math.floor(chance(seed, seed * 0.7, 7) * tones)

export const jitter = (seed: number, index: number, reach: number) => (chance(seed, index, 11) - 0.5) * 2 * reach

interface SlabProps { x: number; y: number; w: number; h: number; r?: number; m: string; tone?: number; opacity?: number }

export const Slab = ({ x, y, w, h, r = 2, m, tone, opacity }: SlabProps) =>
  <rect x={x} y={y} width={Math.max(0, w)} height={Math.max(0, h)} rx={r} className={`thing m-${m}`} data-tone={tone} opacity={opacity} />

/** Repeats something along the length, once per `step`, evenly spread. */
export const cellsAlong = (long: number, step: number) => {
  const count = Math.max(1, Math.round(long / step))
  const size = long / count
  return range(count).map((index) => ({ index, size, at: -long / 2 + size * (index + 0.5) }))
}
