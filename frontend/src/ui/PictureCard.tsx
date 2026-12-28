import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { classes } from './classes'

/** A picture that opens something. `actions` stay usable on top of it. */
export function PictureCard({
  to,
  onOpen,
  art,
  title,
  children,
  ribbon,
  actions,
  className,
  titleClass = 'text-title',
}: {
  to?: string
  onOpen?: () => void
  art: ReactNode
  title: ReactNode
  children?: ReactNode
  /** Stands at the top left, over the picture. */
  ribbon?: ReactNode
  actions?: ReactNode
  className?: string
  titleClass?: string
}) {
  const cover = 'text-left after:absolute after:inset-0 after:z-1 after:content-[""] focus-visible:outline-none focus-visible:after:rounded-panel focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-(--focus)'
  return (
    <article className={classes('group/card @container/card relative isolate flex flex-col justify-end overflow-hidden rounded-panel bg-sheet', className)}>
      <div className="card-art absolute inset-0 -z-1 overflow-hidden transition-transform duration-700 group-hover/card:scale-[1.04]">{art}</div>
      <div className="caption">
        <h3 className={classes('font-display text-balance wrap-anywhere', titleClass)}>
          {to ? (
            <Link to={to} className={cover}>
              {title}
            </Link>
          ) : (
            <button type="button" onClick={onOpen} className={classes(cover, 'font-[inherit]')}>
              {title}
            </button>
          )}
        </h3>
        {children}
      </div>
      {ribbon && <div className="pointer-events-none absolute top-3 left-3 z-2 flex max-w-[calc(100%-24px)]">{ribbon}</div>}
      {actions && <div className="absolute top-2.5 right-2.5 z-2 flex gap-1.5">{actions}</div>}
    </article>
  )
}
