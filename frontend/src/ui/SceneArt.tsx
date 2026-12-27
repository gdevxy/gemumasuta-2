import { useRef } from 'react'
import type { Id, Mood } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { Atmosphere, type Presence } from './atmosphere/Atmosphere'
import type { Photo } from './atmosphere/places'
import { classes } from './classes'
import { pick } from './hash'
import { Poster } from './posters'
import { useWorld } from './worlds'

const PHOTOS: Record<Mood, readonly [Photo, ...Photo[]]> = {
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
  /** Lets the place come alive. Only for the one picture a whole page happens in. */
  alive?: Presence
}

/** Decoration that fills its box: the scene's own picture, or the game's picture for its mood. */
export function SceneArt({ mood, pictureId, seed = '', className, alive }: SceneArtProps) {
  const { pictures } = useWorld()
  const picture = useRef<HTMLImageElement>(null)
  const fill = classes('absolute inset-0 size-full object-cover', className)
  if (!pictureId && pictures === 'posters') return <Poster mood={mood} seed={seed} className={fill} />
  const photo = pictureId ? null : pick(PHOTOS[mood], seed)
  return (
    <>
      <img ref={picture} src={pictureId ? pictureUrl(pictureId) : `/scenes/${photo}.webp`} alt="" className={fill} />
      {alive && pictures === 'photos' && <Atmosphere picture={picture} mood={mood} photo={photo} presence={alive} />}
    </>
  )
}
