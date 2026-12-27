import type { BattleMap } from '@/api/contract'
import { type Glow, glowsOf, inTheAir, seenFloor, type Speck, specksOf, whereItFalls } from './particles'
import type { Air, Look } from './weather'

/** All that the air above one map is made of. */
export interface AirScene {
  width: number
  height: number
  air: Air
  cloudy: boolean
  specks: Speck[]
  glows: Glow[]
  /** For every square, in rows: whether things fall on it, whether it has air, whether its floor is seen, and nothing. */
  squares: Uint8Array
}

const INDOORS: ReadonlySet<Look> = new Set(['hearth', 'cave', 'dungeon'])

/** Clouds draw their shadows over places that lie under the open sky by day. */
const isCloudy = ({ hour, look, mist, roofed }: Air) => hour === 'day' && mist === 0 && roofed.all.length === 0 && !INDOORS.has(look)

const squaresOf = (map: BattleMap, air: Air, players: boolean) => {
  const [open, space, floor] = [whereItFalls(map, air, players), inTheAir(map, air, players), seenFloor(map, players)]
  const squares = new Uint8Array(map.width * map.height * 4)
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) squares.set([open, space, floor].map((region) => (region.has(x, y) ? 255 : 0)), (y * map.width + x) * 4)
  return squares
}

export const sceneOf = (map: BattleMap, air: Air, players: boolean): AirScene => ({
  width: map.width, height: map.height, air, cloudy: isCloudy(air),
  specks: specksOf(map, air, players), glows: glowsOf(map, players), squares: squaresOf(map, air, players),
})

export const isMisty = ({ air, cloudy }: AirScene) => air.mist > 0 || cloudy

export const isEmpty = (scene: AirScene) => scene.specks.length === 0 && !isMisty(scene)
