import { type CSSProperties, useState } from 'react'
import type { Id, Person } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { classes, Portrait } from '@/ui'

const PAINTED = 3 / 4
/** The shapes of a phone, held upright and lying down. */
const NARROWEST = 9 / 16
const WIDEST = 16 / 9

/** Takes the shape of the portrait. One that is more extreme than any screen stays whole, in front of itself out of focus. */
export function PortraitFrame({ person }: { person: Person }) {
  const { portraitId } = person
  const [seen, setSeen] = useState<{ id: Id; shape: number } | null>(null)
  const shape = portraitId && seen ? seen.shape : PAINTED
  const frame = Math.min(WIDEST, Math.max(NARROWEST, shape))
  return (
    <div
      style={{ '--shape': frame } as CSSProperties}
      className="aspect-(--shape) w-[min(var(--widest),var(--tallest)*var(--shape))] shrink-0 [--tallest:clamp(260px,46vh,360px)] [--widest:100%] md:max-lg:[--widest:55%] lg:[--tallest:min(533px,100vh-190px)]"
    >
      {portraitId ? (
        <span aria-hidden="true" className="relative block size-full overflow-hidden rounded-[min(var(--round-panel),12%)] bg-soft">
          {shape !== frame && <img src={pictureUrl(portraitId)} alt="" className="absolute inset-0 size-full scale-150 object-cover blur-2xl brightness-60" />}
          <img
            key={portraitId}
            src={pictureUrl(portraitId)}
            alt=""
            onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => setSeen({ id: portraitId, shape: naturalWidth / naturalHeight })}
            className={classes('absolute inset-0 size-full object-contain transition-opacity', seen?.id !== portraitId && 'opacity-0')}
          />
        </span>
      ) : (
        <Portrait person={person} className="size-full" />
      )}
    </div>
  )
}
