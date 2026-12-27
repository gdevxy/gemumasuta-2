import { describe, expect, it } from 'vitest'
import type { BattleMap, Piece } from '@/api/contract'
import { glowsOf, inTheAir, specksOf } from './particles'
import { airOf } from './weather'

const piece = (over: Partial<Piece>): Piece => ({ kind: 'COVER', thing: null, x: 0, y: 0, w: 1, h: 1, state: null, variant: null, facing: null, note: '', ...over }) as Piece

const walls = (x: number, y: number, w: number, h: number) => [
  piece({ kind: 'WALL', x, y, w }), piece({ kind: 'WALL', x, y: y + h - 1, w }),
  piece({ kind: 'WALL', x, y: y + 1, h: h - 2 }), piece({ kind: 'WALL', x: x + w - 1, y: y + 1, h: h - 2 }),
]

const map = (over: Partial<BattleMap>): BattleMap => ({ width: 20, height: 12, ground: 'ASPHALT', pictureId: null, pieces: [], rooms: [], ...over }) as BattleMap

const lamp = piece({ kind: 'LIGHT', x: 2, y: 2 })
const specks = (place: BattleMap, era: 'modern' | 'fantastic', players = false) => specksOf(place, airOf(place, era), players)
const isIn = ({ x, y }: { x: number; y: number }, left: number, top: number, wide: number, high: number) => x >= left && x < left + wide && y >= top && y < top + high

describe('what moves above a map', () => {
  it('is always the same for the same map', () => {
    const street = map({ pieces: [lamp] })
    expect(specks(street, 'modern')).toEqual(specks(street, 'modern'))
  })

  it('lets rain splash on the street but not in the house', () => {
    const drops = specks(map({ pieces: [lamp, ...walls(8, 2, 8, 8)] }), 'modern').filter(({ kind }) => kind === 'rain' || kind === 'splash')
    expect(drops.length).toBeGreaterThan(100)
    expect(drops.filter((drop) => isIn(drop, 9, 3, 6, 6))).toEqual([])
  })

  it('lets no snow fall in front of a chasm', () => {
    const flakes = specks(map({ ground: 'SNOW', pieces: [piece({ kind: 'WATER', thing: 'CHASM', x: 4, y: 0, w: 8, h: 12 })] }), 'fantastic').filter(({ kind }) => kind === 'snow')
    expect(flakes.length).toBeGreaterThan(50)
    expect(flakes.filter((flake) => isIn(flake, 4, 0, 8, 12))).toEqual([])
  })

  it('never carries more than a screen can move', () => {
    const forest = Array.from({ length: 40 }, (_, index) => piece({ x: index, y: 3, w: 2, h: 2, state: 'BURNING' }))
    expect(specks(map({ width: 60, height: 60, pieces: [lamp, ...forest] }), 'modern').length).toBeLessThan(2_200)
  })

  it('lets embers and smoke rise from what burns', () => {
    const kinds = new Set(specks(map({ ground: 'GRASS', pieces: [piece({ x: 5, y: 5, w: 2, h: 2, state: 'BURNING' })] }), 'fantastic').map(({ kind }) => kind))
    expect(kinds).toContain('ember')
    expect(kinds).toContain('smoke')
  })

  it('sets a thing on fire where it stands, with tongues of many sizes', () => {
    const flames = specks(map({ ground: 'GRASS', pieces: [piece({ x: 5, y: 5, w: 3, h: 2, state: 'BURNING' })] }), 'fantastic').filter(({ kind }) => kind === 'flame')
    expect(flames.length).toBeGreaterThan(8)
    expect(flames.every((flame) => isIn(flame, 5, 4.8, 3, 2.2))).toBe(true)
    expect(new Set(flames.map(({ size }) => size.toFixed(2))).size).toBeGreaterThan(5)
  })

  it('has no flame on a torch that is out', () => {
    const torch = (state: Piece['state']) => specks(map({ ground: 'GRASS', pieces: [piece({ kind: 'LIGHT', thing: 'TORCH', x: 5, y: 5, state })] }), 'fantastic').some(({ kind }) => kind === 'flame')
    expect(torch(null)).toBe(true)
    expect(torch('OFF')).toBe(false)
  })

  it('shows nothing of a thing that only comes later', () => {
    const later = map({ ground: 'GRASS', pieces: [piece({ thing: 'LAVA', x: 5, y: 5, w: 3, h: 3, state: 'ABSENT' })] })
    expect(specks(later, 'fantastic').some(({ kind }) => kind === 'ember')).toBe(false)
    expect(glowsOf(later, false)).toEqual([])
  })
})

describe('a room the players have not seen', () => {
  const room = { name: 'Crypt', x: 10, y: 0, w: 10, h: 12, unexplored: true } as BattleMap['rooms'][number]
  const secrets = [piece({ x: 13, y: 5, w: 2, h: 2, state: 'BURNING' }), piece({ kind: 'LIGHT', thing: 'CRYSTAL', x: 16, y: 8 }), piece({ kind: 'LIGHT', thing: 'BRAZIER', x: 12, y: 2 })]

  for (const ground of ['ASPHALT', 'GRASS', 'SNOW', 'FLAGSTONE', 'SAND'] as const) {
    it(`gives nothing away on their screen over ${ground.toLowerCase()}`, () => {
      const place = map({ ground, pieces: [lamp, ...secrets], rooms: [room] })
      const era = ground === 'ASPHALT' ? 'modern' : 'fantastic'
      expect(specks(place, era, true).filter((speck) => isIn(speck, 10, 0, 10, 12))).toEqual([])
      expect(glowsOf(place, true)).toHaveLength(1)
      expect(inTheAir(place, airOf(place, era), true).all.filter((spot) => isIn(spot, 10, 0, 10, 12))).toEqual([])
    })
  }

  it('is alive for the game master', () => {
    const place = map({ ground: 'GRASS', pieces: [lamp, ...secrets], rooms: [room] })
    expect(specks(place, 'fantastic').some((speck) => isIn(speck, 10, 0, 10, 12))).toBe(true)
    expect(glowsOf(place, false)).toHaveLength(4)
  })
})
