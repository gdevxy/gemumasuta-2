import { Link } from 'react-router'
import { classes, Mark } from '@/ui'
import { ProfileMenu } from './ProfileMenu'

const MARK = 'size-9 transition-transform duration-300 group-hover/home:scale-108 group-active/home:scale-95'

/** The mark at the top left of every page, and the way back to all stories. */
export const ToStories = ({ className, wordClass, calm }: { className?: string; wordClass?: string; calm?: boolean }) => (
  <Link to="/" className={classes('group/home flex min-w-11 shrink-0 items-center gap-2.5 font-display text-[25px]', className)}>
    <Mark place calm={calm} className={MARK} />
    <span className={classes('text-mute transition-colors group-hover/home:text-ink', wordClass)}>Stories</span>
  </Link>
)

/** The top of every page that belongs to no story. */
export const PageBar = ({ home = false }: { home?: boolean }) => (
  <header className="gutter flex min-h-[66px] items-center justify-between gap-4">
    {home
      ? <span data-wakes-mark className="flex items-center gap-2.5 font-display text-[27px]"><Mark place className="size-9" />Gemumasuta</span>
      : <ToStories className="min-h-13" />}
    <ProfileMenu />
  </header>
)
