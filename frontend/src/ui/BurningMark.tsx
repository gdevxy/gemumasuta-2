import type { ReactNode } from 'react'
import { classes } from './classes'
import { Embers, FullFire } from './fire'
import { FULL_FIELD } from './markLines'

/** The mark while something is loading: it ignites, and then burns until it is taken away. The loading screen in index.html is the same one. */
export const BurningMark = ({ className, children }: { className?: string; children?: ReactNode }) => (
  <div aria-hidden="true" className={classes('mark burning', className)}>
    <svg className="full" viewBox={FULL_FIELD} fill="none" strokeLinecap="round"><FullFire /></svg>
    {children}
    <Embers />
  </div>
)
