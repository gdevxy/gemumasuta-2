import type { BattleMap, Piece } from '@/api/contract'
import { headingOf } from '../Things'
import { chanceOf, type Kit } from './kit'

export interface Lamp { x: number; y: number; z: number; color: string; power: number; reach: number; /** How much of it dances. */ alive: boolean }

const FLAME = '#ff8a3a'
const IRON = '#3c3e41'

export const isLit = ({ kind, state }: Piece) => (kind === 'LIGHT' ? state === null : state === 'BURNING')

const middleOf = ({ x, y, w, h }: Piece) => ({ x: x + w / 2, z: y + h / 2 })

const flame = (piece: Piece, y: number, power: number, reach: number): Lamp => ({ ...middleOf(piece), y, color: FLAME, power, reach, alive: true })

/** Builds what holds the light. A lit one also answers how it shines. */
const lamp = (kit: Kit, piece: Piece, lit: boolean): Lamp | null => {
  const { x, z } = middleOf(piece)
  const chance = chanceOf(piece.x * 3 + piece.y * 11)
  const glow = lit ? 5 : 0
  switch (piece.thing) {
    case 'NEON': {
      const long = Math.max(piece.w, piece.h) - 0.3
      const color = ['#ff3d8b', '#35d6ff', '#a56bff'][(piece.variant ?? piece.x + piece.y) % 3] ?? '#ff3d8b'
      kit.within(x, z, piece.w >= piece.h ? 0 : 90, () => {
        kit.box(long + 0.12, 0.1, 0.24, { at: [0, 0.9, 0], color: '#22282b', of: 'metal' })
        kit.rod(0.045, long, { at: [0, 0.98, 0], turn: [0, 0, Math.PI / 2], color: lit ? color : '#6b6f72', glow }, { sides: 10 })
      })
      return { x, z, y: 1.15, color, power: 9, reach: 9, alive: false }
    }
    case 'FIRE': {
      for (let stone = 0; stone < 9; stone++) {
        const angle = (stone / 9) * Math.PI * 2
        kit.lump([0.1, 0.09, 0.1], { at: [x + Math.cos(angle) * 0.36, 0.06, z + Math.sin(angle) * 0.36], turn: [0, chance(0, 6), 0], color: '#7d7a74', of: 'stone' }, { chance })
      }
      for (let log = 0; log < 5; log++) kit.within(x, z, log * 72 + chance(-12, 12), () => kit.rod(0.05, 0.42, { at: [0.12, 0.13, 0], turn: [0, 0, Math.PI / 2 - 0.4], color: '#2a1c12', of: 'bark' }, { sides: 8 }))
      for (let coal = 0; coal < 14; coal++) kit.lump([0.045, 0.03, 0.045], { at: [x + chance(-0.19, 0.19), 0.05, z + chance(-0.19, 0.19)], color: lit ? '#ff5a1a' : '#26221f', glow: lit ? 3 : 0, of: 'stone' }, { chance, detail: 0 })
      return flame(piece, 0.95, 15, 12)
    }
    case 'TORCH':
      kit.box(0.24, 0.05, 0.24, { at: [x, 0.03, z], color: IRON, of: 'metal' })
      kit.rod(0.035, 0.95, { at: [x, 0.48, z], color: IRON, of: 'metal' }, { sides: 8 })
      kit.rod(0.05, 0.16, { at: [x, 1, z], color: '#59391f', of: 'wood' }, { top: 0.09, sides: 10 })
      kit.lump([0.06, 0.08, 0.06], { at: [x, 1.1, z], color: lit ? '#ff9a3a' : '#26221f', glow }, { chance })
      return flame(piece, 1.15, 13, 11)
    case 'BRAZIER':
      for (let leg = 0; leg < 3; leg++) kit.rod(0.03, 0.6, { at: [x + Math.cos(leg * 2.1) * 0.22, 0.28, z + Math.sin(leg * 2.1) * 0.22], color: IRON, of: 'metal' }, { sides: 7 })
      kit.rod(0.2, 0.2, { at: [x, 0.6, z], color: IRON, of: 'metal' }, { top: 0.35, sides: 22 })
      kit.ring(0.35, 0.028, { at: [x, 0.7, z], turn: [Math.PI / 2, 0, 0], color: '#55585c', of: 'metal' })
      for (let coal = 0; coal < 26; coal++) kit.lump([0.055, 0.045, 0.055], { at: [x + chance(-0.2, 0.2), 0.7, z + chance(-0.2, 0.2)], color: lit ? (chance() > 0.4 ? '#ff5a1a' : '#4d1d0c') : '#26221f', glow: lit ? 2.6 : 0, of: 'stone' }, { chance, detail: 0 })
      return flame(piece, 1.15, 17, 13)
    case 'CANDLES':
      for (let index = 0; index < 7; index++) {
        const [cx, cz, high] = [x + chance(-0.27, 0.27), z + chance(-0.27, 0.27), chance(0.1, 0.34)]
        kit.rod(0.045, high, { at: [cx, high / 2, cz], color: '#e6dcc0', of: 'paper' }, { sides: 12 })
        kit.rod(0.09, 0.015, { at: [cx, 0.01, cz], color: '#d8cba8', of: 'paper' }, { sides: 12 })
        if (lit) kit.lump([0.02, 0.05, 0.02], { at: [cx, high + 0.045, cz], color: '#ffc061', glow: 9 }, { chance })
      }
      return { x, z, y: 0.75, color: '#ffa54d', power: 7, reach: 8, alive: true }
    case 'CRYSTAL': {
      const color = ['#58d7ff', '#b07bff', '#6dffb8'][(piece.variant ?? piece.x + piece.y) % 3] ?? '#58d7ff'
      for (let index = 0; index < 7; index++) {
        const [size, angle] = [index === 0 ? 0.17 : chance(0.06, 0.12), index * 1.05]
        const out = index === 0 ? 0 : 0.24
        kit.rod(size, size * 4, { at: [x + Math.cos(angle) * out, size * 1.8, z + Math.sin(angle) * out], turn: [Math.sin(angle) * out * 2, 0, -Math.cos(angle) * out * 2], color, of: 'crystal', glow: lit ? 0.75 : 0 }, { top: size * 0.2, sides: 6 })
      }
      return { x, z, y: 0.9, color, power: 9, reach: 9, alive: false }
    }
    default:
      kit.rod(0.2, 0.08, { at: [x, 0.04, z], color: '#2a3033', of: 'metal' }, { sides: 20 })
      kit.rod(0.035, 0.95, { at: [x, 0.48, z], color: '#5b6a72', of: 'metal' }, { sides: 8 })
      kit.rod(0.21, 0.12, { at: [x, 1, z], color: '#38424a', of: 'metal' }, { top: 0.13, sides: 24 })
      kit.lump([0.12, 0.06, 0.12], { at: [x, 1.08, z], color: lit ? '#ffd9a0' : '#7d8285', glow }, { chance: () => 0, detail: 2 })
      return { x, z, y: 1.35, color: '#ffc387', power: 14, reach: 11, alive: false }
  }
}

const beams = (piece: Piece, map: BattleMap): Lamp => {
  const heading = (headingOf(piece, map) * Math.PI) / 180
  const { x, z } = middleOf(piece)
  const ahead = Math.max(piece.w, piece.h) / 2 + 0.7
  return { x: x + Math.cos(heading) * ahead, z: z + Math.sin(heading) * ahead, y: 0.55, color: '#ffe0b0', power: 4, reach: 6, alive: false }
}

const HOTTEST = 5

export const lights = (kit: Kit, map: BattleMap): Lamp[] => map.pieces.flatMap((piece) => {
  const lit = isLit(piece)
  if (piece.kind === 'LIGHT') {
    const light = lamp(kit, piece, lit)
    return lit && light ? [light] : []
  }
  if (lit) return [flame(piece, 1.7, 22, 13)]
  if (piece.kind === 'VEHICLE' && piece.state === null && ['CAR', 'VAN', 'TRUCK'].includes(piece.thing ?? 'CAR')) return [beams(piece, map)]
  if (piece.thing === 'LAVA') {
    const [across, down] = [Math.ceil(piece.w / HOTTEST), Math.ceil(piece.h / HOTTEST)]
    return Array.from({ length: across * down }, (_, index) => ({
      x: piece.x + ((index % across) + 0.5) * (piece.w / across), z: piece.y + (Math.floor(index / across) + 0.5) * (piece.h / down), y: 0.7,
      color: '#ff4a12', power: 13, reach: 9, alive: true,
    }))
  }
  return []
})
