import type { Id, Mood } from '@/api/contract'
import { classes } from './classes'
import { useGameFace } from './GameFace'
import { SceneArt } from './SceneArt'

export interface BackdropProps {
  mood: Mood
  pictureId?: Id | null
  seed?: string
  /** `scene` shows the picture behind a large title, `quiet` keeps it out of the way of dense pages. */
  tone?: 'scene' | 'quiet'
}

const NIGHT_VEIL = {
  scene:
    'bg-[linear-gradient(0deg,rgb(6_15_14/.97)_8%,rgb(6_15_14/.8)_48%,rgb(6_15_14/.12)_82%,rgb(6_15_14/.62))] max-md:bg-[linear-gradient(0deg,rgb(6_15_14/.95),rgb(6_15_14/.5))]',
  quiet: 'bg-[rgb(6_15_14/.86)]',
}

/** The place the whole page happens in. */
export function Backdrop({ tone = 'scene', ...art }: BackdropProps) {
  if (useGameFace() === 'paranoia-perfect') return tone === 'scene' ? <Billboard {...art} /> : <Rings />
  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden bg-ground">
      <SceneArt key={`${art.mood}${art.seed}`} {...art} className="animate-[fade_1.1s]" />
      <div className={classes('absolute inset-0', NIGHT_VEIL[tone])} />
    </div>
  )
}

function Billboard(art: Omit<BackdropProps, 'tone'>) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-ground">
      <div className="absolute inset-x-0 top-0 h-(--billboard) overflow-hidden rounded-b-[clamp(22px,4vw,56px)]">
        <SceneArt key={`${art.mood}${art.seed}`} {...art} className="animate-[fade_.4s]" />
      </div>
    </div>
  )
}

function Rings() {
  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden bg-ground">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMin slice" className="size-full" fill="none" stroke="#ffc21f" strokeWidth="70">
        {[180, 330, 480, 630, 780].map((radius) => (
          <circle key={radius} cx="1400" cy="80" r={radius} />
        ))}
      </svg>
    </div>
  )
}
