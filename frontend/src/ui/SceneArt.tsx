import { useRef } from 'react'
import type { Atmosphere as Told, Id, Mood } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { Atmosphere, type Presence } from './atmosphere/Atmosphere'
import { addressOf, atmosphereOf, type PictureSize, pictureOf } from './atmosphere/pictures'
import { classes } from './classes'
import { Poster } from './posters'
import { useFace } from './GameFace'

export interface SceneArtProps {
  mood: Mood
  /** What the place feels like, when somebody said so. */
  atmosphere?: Told | null
  pictureId?: Id | null
  /** Any stable text, so that two scenes of one mood can look different. */
  seed?: string
  className?: string
  size?: PictureSize
  /** Lets the place come alive. Only for the one picture a whole page happens in. */
  alive?: Presence
  /** For one of many pictures on a page: it is fetched when somebody comes near. */
  lazy?: boolean
}

/** Decoration that fills its box: the scene's own picture, or the game's picture for its mood. */
export function SceneArt({ mood, atmosphere = null, pictureId, seed = '', className, size = 'full', alive, lazy = false }: SceneArtProps) {
  const { pictures, hours } = useFace()
  const picture = useRef<HTMLImageElement>(null)
  const fill = classes('absolute inset-0 size-full object-cover', className)
  if (!pictureId && pictures === 'posters') return <Poster mood={mood} seed={seed} className={fill} />
  const feeling = atmosphereOf(mood, atmosphere, seed, hours)
  const address = pictureId ? pictureUrl(pictureId) : addressOf(pictureOf(mood, feeling), size)
  return (
    <>
      <img ref={picture} {...((lazy || (pictureId && size !== 'full')) && { loading: 'lazy', decoding: 'async' })} src={address} alt="" className={fill} />
      {alive && pictures === 'photos' && <Atmosphere picture={picture} mood={mood} atmosphere={pictureId ? null : feeling} presence={alive} />}
    </>
  )
}
