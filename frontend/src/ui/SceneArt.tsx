import type { Id, Mood } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { classes } from './classes'
import { pick } from './hash'
import { Poster } from './posters'
import { useWorld } from './worlds'

const PHOTOS: Record<Mood, readonly [string, ...string[]]> = {
  STREET: ['street'],
  INTERIOR: ['bar'],
  INDUSTRIAL: ['docks', 'store'],
  CLINICAL: ['pod'],
  OPEN_ROAD: ['road'],
  SKYLINE: ['city'],
  TAVERN: ['tavern'],
  VILLAGE: ['village'],
  FOREST: ['forest'],
  MOUNTAINS: ['mountains'],
  DUNGEON: ['dungeon'],
  HALL: ['hall'],
}

export interface SceneArtProps {
  mood: Mood
  pictureId?: Id | null
  /** Any stable text, so that two scenes of one mood can look different. */
  seed?: string
  className?: string
}

/** Decoration that fills its box: the scene's own picture, or the game's picture for its mood. */
export function SceneArt({ mood, pictureId, seed = '', className }: SceneArtProps) {
  const { pictures } = useWorld()
  const fill = classes('absolute inset-0 size-full object-cover', className)
  if (!pictureId && pictures === 'posters') return <Poster mood={mood} seed={seed} className={fill} />
  return <img src={pictureId ? pictureUrl(pictureId) : `/scenes/${pick(PHOTOS[mood], seed)}.webp`} alt="" className={fill} />
}
