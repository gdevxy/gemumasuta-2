import { Link } from 'react-router'
import { ProfileMenu } from './ProfileMenu'

/** The top of every page that belongs to no story. */
export const PageBar = ({ home = false }: { home?: boolean }) => (
  <header className="gutter flex min-h-[66px] items-center justify-between gap-4">
    {home
      ? <span className="font-display text-[27px]">Gemumasuta</span>
      : <Link to="/" className="flex min-h-13 items-center font-display text-[25px] text-mute hover:text-ink">Stories</Link>}
    <ProfileMenu />
  </header>
)
