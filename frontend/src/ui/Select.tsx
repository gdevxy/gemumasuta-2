import type { SelectHTMLAttributes } from 'react'
import { classes } from './classes'
import { Icon } from './Icon'

/** The browser's own list with an arrow that has room to breathe. Needs a label or an aria-label. */
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select {...rest} className={classes('min-h-11 w-full appearance-none truncate pr-10 [&_option]:bg-sheet', className)}>
        {children}
      </select>
      <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-mute">
        <Icon name="down" size={18} />
      </span>
    </span>
  )
}
