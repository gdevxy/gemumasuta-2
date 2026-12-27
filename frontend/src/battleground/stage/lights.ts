import { type BufferGeometry, Color, Float32BufferAttribute, PlaneGeometry } from 'three'
import type { BattleMap, Piece } from '@/api/contract'
import { headingOf } from '../Things'
import { colorOf, isLit } from '../glow'
import { chanceOf, type Kit } from './kit'
import { BEAM } from './surfaces'

export interface Lamp {
  x: number; y: number; z: number; color: string; power: number; reach: number
  /** How much of it dances. */
  alive: boolean
  /** How far it stretches to both sides of its middle, along x and z. Nothing shines from a single point. */
  span?: readonly [number, number]
}

const FLAME = '#ff8c38'
const IRON = '#3c3e41'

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
      const color = colorOf(piece)
      kit.within(x, z, piece.w >= piece.h ? 0 : 90, () => {
        kit.box(long + 0.12, 0.1, 0.24, { at: [0, 0.9, 0], color: '#22282b', of: 'metal' })
        kit.rod(0.045, long, { at: [0, 0.98, 0], turn: [0, 0, Math.PI / 2], color: lit ? color : '#6b6f72', glow }, { sides: 10 })
      })
      return { x, z, y: 1.12, color, power: 10, reach: 9, alive: false, span: piece.w >= piece.h ? [long / 2, 0] : [0, long / 2] }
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
      const color = colorOf(piece)
      for (let index = 0; index < 14; index++) {
        const [size, long, lean] = index < 3 ? [chance(0.075, 0.095), chance(0.6, 0.85), chance(0.4, 0.8)] : [chance(0.035, 0.06), chance(0.3, 0.6), chance(0.8, 1.3)]
        kit.within(x, z, index * 137.5 + chance(-14, 14), () => {
          const along = (far: number): readonly [number, number, number] => [Math.sin(lean) * far + 0.05, Math.cos(lean) * far, 0]
          kit.rod(size * 1.15, long, { at: along(long / 2), turn: [0, 0, -lean], color, of: 'crystal', glow: lit ? 0.8 : 0 }, { top: size, sides: 6 })
          kit.rod(size, size * 2.6, { at: along(long + size * 1.3), turn: [0, 0, -lean], color, of: 'crystal', glow: lit ? 1 : 0 }, { top: size * 0.08, sides: 6 })
        })
      }
      return { x, z, y: 0.9, color, power: 8, reach: 9, alive: false }
    }
    default:
      kit.rod(0.2, 0.08, { at: [x, 0.04, z], color: '#2a3033', of: 'metal' }, { sides: 20 })
      kit.rod(0.035, 0.95, { at: [x, 0.48, z], color: '#5b6a72', of: 'metal' }, { sides: 8 })
      kit.rod(0.21, 0.12, { at: [x, 1, z], color: '#38424a', of: 'metal' }, { top: 0.13, sides: 24 })
      kit.lump([0.12, 0.06, 0.12], { at: [x, 1.08, z], color: lit ? '#ffd9a0' : '#7d8285', glow }, { chance: () => 0, detail: 2 })
      return { x, z, y: 1.35, color: '#ffc387', power: 14, reach: 11, alive: false }
  }
}

const BEAM_LONG = 5
const LAMPLIGHT = '#ffe0b0'

/** How far a car can see before there is a wall. */
const clearAhead = (map: BattleMap, x: number, z: number, dx: number, dz: number) => {
  const walls = map.pieces.filter(({ kind, thing, state }) => (kind === 'WALL' && thing === null && state !== 'BROKEN') || (kind === 'DOOR' && state !== 'OPEN' && state !== 'BROKEN'))
  for (let far = 0; far < BEAM_LONG; far += 0.25) {
    const [at, down] = [x + dx * far, z + dz * far]
    if (at < 0 || down < 0 || at > map.width || down > map.height || walls.some((wall) => at >= wall.x && at < wall.x + wall.w && down >= wall.y && down < wall.y + wall.h)) return far
  }
  return BEAM_LONG
}

/** A cone of light that lies in the air, brightest at the lamp and gone where it ends. */
const cone = (x: number, z: number, turn: number, long: number) => {
  const shape = new PlaneGeometry(1, 1, 16, 10).toNonIndexed()
  const at = shape.getAttribute('position')
  const [colors, { r, g, b }] = [new Float32Array(at.count * 3), new Color(LAMPLIGHT)]
  for (let index = 0; index < at.count; index++) {
    const [along, aside] = [at.getX(index) + 0.5, at.getY(index) * 2]
    const [ahead, across] = [along * long, aside * (0.12 + along * long * 0.24)]
    const bright = 0.62 * (1 - aside * aside) ** 1.5 * (1 - along) ** 1.4 / (0.35 + along * 1.6)
    at.setXYZ(index, x + Math.cos(turn) * ahead - Math.sin(turn) * across, 0.42, z + Math.sin(turn) * ahead + Math.cos(turn) * across)
    colors.set([r * bright, g * bright, b * bright], index * 3)
  }
  shape.deleteAttribute('uv')
  shape.setAttribute('normal', new Float32BufferAttribute(Array.from({ length: at.count }, () => [0, 1, 0]).flat(), 3))
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3))
  shape.setAttribute('made', new Float32BufferAttribute(Array.from({ length: at.count }, () => [BEAM, 0, 0]).flat(), 3))
  shape.setAttribute('local', new Float32BufferAttribute(new Float32Array(at.count * 3), 3))
  return shape
}

const headlights = (piece: Piece, map: BattleMap, cones: BufferGeometry[]): Lamp[] => {
  const turn = (headingOf(piece, map) * Math.PI) / 180
  const { x, z } = middleOf(piece)
  const [dx, dz] = [Math.cos(turn), Math.sin(turn)]
  const bumper = Math.max(piece.w, piece.h) / 2
  const long = clearAhead(map, x + dx * (bumper + 0.1), z + dz * (bumper + 0.1), dx, dz)
  if (long < 0.75) return [{ x: x + dx * (bumper + 0.2), z: z + dz * (bumper + 0.2), y: 0.5, color: LAMPLIGHT, power: 2, reach: 3, alive: false }]
  const apart = Math.min(piece.w, piece.h) * 0.3
  for (const side of [-apart, apart]) cones.push(cone(x + dx * bumper - dz * side, z + dz * bumper + dx * side, turn, long))
  const [middle, reach] = [bumper + 0.5 + long * 0.28, long * 0.24]
  return [{ x: x + dx * middle, z: z + dz * middle, y: 0.6, color: LAMPLIGHT, power: 8, reach: 6, alive: false, span: [dx * reach, dz * reach] }]
}

const HOTTEST = 5

export const lights = (kit: Kit, map: BattleMap, cones: BufferGeometry[]): Lamp[] => map.pieces.flatMap((piece) => {
  const lit = isLit(piece)
  if (piece.kind === 'LIGHT') {
    const light = lamp(kit, piece, lit)
    return lit && light ? [light] : []
  }
  if (lit) return [{ ...flame(piece, 1.6, 22, 13), span: [piece.w * 0.1, piece.h * 0.1] }]
  if (piece.kind === 'VEHICLE' && piece.state === null && ['CAR', 'VAN', 'TRUCK'].includes(piece.thing ?? 'CAR')) return headlights(piece, map, cones)
  if (piece.thing === 'LAVA') {
    const [across, down] = [Math.ceil(piece.w / HOTTEST), Math.ceil(piece.h / HOTTEST)]
    return Array.from({ length: across * down }, (_, index) => ({
      x: piece.x + ((index % across) + 0.5) * (piece.w / across), z: piece.y + (Math.floor(index / across) + 0.5) * (piece.h / down), y: 0.7,
      color: '#ff6a18', power: 13, reach: 9, alive: true, span: [piece.w / across / 2.2, piece.h / down / 2.2] as const,
    }))
  }
  return []
})
