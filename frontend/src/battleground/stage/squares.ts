import { DataTexture, LinearFilter } from 'three'
import type { BattleMap } from '@/api/contract'
import { type Air, wallsOf } from '../air/weather'
import { Region } from '../geometry'

/** What the ground has to know about each square: red below a roof, green in water, blue in a room and its walls. Blends between neighbours. */
export const squaresOf = (map: BattleMap, { roofed }: Air) => {
  const water = Region.of(map.pieces.filter(({ kind, thing }) => kind === 'WATER' && thing === null))
  const walls = wallsOf(map.pieces)
  // Walls around a room belong to it, or its floor would fade towards them.
  const shut = (x: number, y: number) => roofed.has(x, y) || (walls.has(x, y) && [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => roofed.has(x + dx, y + dy))))
  const data = new Uint8Array(map.width * map.height * 4)
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) data.set([roofed.has(x, y) ? 255 : 0, water.has(x, y) ? 255 : 0, shut(x, y) ? 255 : 0, 255], (y * map.width + x) * 4)
  }
  const squares = new DataTexture(data, map.width, map.height)
  squares.minFilter = squares.magFilter = LinearFilter
  squares.needsUpdate = true
  return squares
}
