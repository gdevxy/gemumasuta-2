import type { Atmosphere, Id, Mood } from '@/api/contract'
import { classes } from './classes'
import { SceneArt, type SceneArtProps } from './SceneArt'
import type { VeilProps } from '@/faces'
import { useFace } from './GameFace'
import { Part } from './signature'

export interface BackdropProps {
  /** What the game is known by, when nobody says. */
  mood?: Mood
  atmosphere?: Atmosphere | null
  pictureId?: Id | null
  seed?: string
  /** `scene` shows the picture behind a large title, `quiet` keeps it out of the way of dense pages. */
  tone?: 'scene' | 'quiet'
}

const VEIL = {
  scene:
    'bg-[linear-gradient(0deg,rgb(var(--shade)/.97)_8%,rgb(var(--shade)/.83)_44%,rgb(var(--shade)/.75)_52%,rgb(var(--shade)/.43)_68%,rgb(var(--shade)/.21)_80%,rgb(var(--shade)/.2)_84%,rgb(var(--shade)/.3)_88%,rgb(var(--shade)/.62))] max-md:bg-[linear-gradient(0deg,rgb(var(--shade)/.95),rgb(var(--shade)/.58))]',
  /** Nobody knows how bright a picture is that somebody brought, so more of it is covered where the title stands. */
  brought:
    'bg-[linear-gradient(0deg,rgb(var(--shade)/.97)_8%,rgb(var(--shade)/.88)_44%,rgb(var(--shade)/.8)_54%,rgb(var(--shade)/.62)_68%,rgb(var(--shade)/.4)_80%,rgb(var(--shade)/.34)_88%,rgb(var(--shade)/.62))] max-md:bg-[linear-gradient(0deg,rgb(var(--shade)/.95),rgb(var(--shade)/.66))]',
  quiet: 'bg-[rgb(var(--shade)/.86)]',
}

const UsualVeil = ({ tone, brought }: VeilProps) => <div className={classes('grain absolute inset-0', VEIL[tone === 'scene' && brought ? 'brought' : tone])} />

const keyOf = ({ mood, atmosphere, pictureId, seed }: SceneArtProps) => [mood, seed, pictureId, ...Object.values(atmosphere ?? {})].join()

/** The place the whole page happens in. */
export function Backdrop({ tone = 'scene', mood, ...rest }: BackdropProps) {
  const face = useFace()
  const art = { ...rest, mood: mood ?? face.front }
  if (face.pictures === 'posters') return tone === 'scene' ? <Billboard {...art} /> : <Rings />
  return (
    <div aria-hidden="true" className={classes('fixed inset-0 -z-10 overflow-hidden bg-ground', art.pictureId && 'brought')}>
      <SceneArt key={keyOf(art)} {...art} alive={tone} className="animate-[fade_1.1s]" />
      <div className="grade" />
      <Part name="Veil" usual={UsualVeil} with={{ tone, brought: Boolean(art.pictureId) }} />
    </div>
  )
}

function Billboard(art: SceneArtProps) {
  return (
    <div aria-hidden="true" className={classes('watching absolute inset-0 -z-10 overflow-hidden bg-ground', art.pictureId && 'brought')}>
      <div className="absolute inset-x-0 top-0 h-(--billboard) overflow-hidden rounded-b-[clamp(22px,4vw,56px)]">
        <SceneArt key={keyOf(art)} {...art} className="animate-[fade_.4s]" />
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
