import { type RefObject, useEffect, useRef } from 'react'
import type { Mood } from '@/api/contract'
import { canPaint } from '@/battleground/painting'
import './atmosphere.css'
import type { Feeling } from './pictures'

export type Presence = 'scene' | 'quiet'

const PRESENCE = {
  scene: { framesPerSecond: 30, pixels: 750_000 },
  quiet: { framesPerSecond: 20, pixels: 300_000 },
}

export interface AtmosphereProps {
  picture: RefObject<HTMLImageElement | null>
  mood: Mood
  /** Null for a picture that somebody brought. */
  atmosphere: Feeling | null
  presence: Presence
}

/** Brings the place in a picture to life. Without a graphics chip the picture stays as it is. */
export function Atmosphere({ picture, mood, atmosphere, presence }: AtmosphereProps) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const [below, above] = [picture.current, host.current]
    if (!below || !above || !canPaint()) return
    const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let over = false
    let stop = () => {}
    const start = async () => {
      const [{ letItHappen }] = await Promise.all([import('./weather'), below.decode()])
      if (over) return
      stop()
      stop = letItHappen(above, { picture: below, mood, atmosphere, still: lessMotion.matches, ...PRESENCE[presence] })
    }
    const begin = () => void start().catch(() => undefined)
    begin()
    lessMotion.addEventListener('change', begin)
    return () => {
      over = true
      lessMotion.removeEventListener('change', begin)
      stop()
    }
  }, [picture, mood, atmosphere, presence])

  return <div ref={host} className="absolute inset-0" />
}
