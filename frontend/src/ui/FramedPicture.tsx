import { type CSSProperties, type ReactNode, useState } from 'react'
import type { Id } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { classes } from './classes'

/** The shapes of a phone, held upright and lying down. */
const NARROWEST = 9 / 16
const WIDEST = 16 / 9

/**
 * Takes the shape of a picture, for `className` to use as `--shape`. One that is more extreme than any screen stays whole,
 * in front of itself out of focus.
 */
export function FramedPicture({ pictureId, usual, className, rounded, children }: {
  pictureId: Id | null
  /** The shape until the picture has loaded, and without one. */
  usual: number
  className: string
  rounded: string
  /** Stands there without a picture. */
  children?: ReactNode
}) {
  const [seen, setSeen] = useState<{ id: Id; shape: number } | null>(null)
  const shape = pictureId && seen ? seen.shape : usual
  const frame = Math.min(WIDEST, Math.max(NARROWEST, shape))
  return (
    <div style={{ '--shape': frame } as CSSProperties} className={classes('aspect-(--shape)', className)}>
      {pictureId ? (
        <span aria-hidden="true" className={classes('relative block size-full overflow-hidden bg-soft', rounded)}>
          {shape !== frame && <img src={pictureUrl(pictureId)} alt="" className="absolute inset-0 size-full scale-150 object-cover blur-2xl brightness-60" />}
          <img
            key={pictureId}
            src={pictureUrl(pictureId)}
            alt=""
            onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => setSeen({ id: pictureId, shape: naturalWidth / naturalHeight })}
            className={classes('absolute inset-0 size-full object-contain transition-opacity', seen?.id !== pictureId && 'opacity-0')}
          />
        </span>
      ) : children}
    </div>
  )
}
