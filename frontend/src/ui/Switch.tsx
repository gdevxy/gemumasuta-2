import type { ReactNode } from 'react'
import { classes } from './classes'

interface Props {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Sends `true` along with the form around it while it is on. */
  name?: string
  label: string
  children?: ReactNode
  className?: string
}

export const Switch = ({ checked, onChange, name, label, children, className }: Props) => (
  <label className={classes('grid min-h-11 cursor-pointer grid-cols-[46px_minmax(0,1fr)] items-start gap-x-3.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)', className)}>
    <input type="checkbox" role="switch" name={name} value="true" aria-label={label} className="peer sr-only" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    <span aria-hidden="true"
      className="mt-0.5 flex h-7 w-11.5 items-center rounded-full border-2 border-mute px-0.75 text-mute transition-colors peer-checked:border-known peer-checked:bg-known peer-checked:text-sheet">
      <span className={classes('size-4.5 rounded-full bg-current transition-transform', checked && 'translate-x-4.5')} />
    </span>
    <span className="min-w-0 self-center"><span className="block leading-snug font-bold">{label}</span>{children && <span className="mt-0.5 block text-pretty text-mute">{children}</span>}</span>
  </label>
)
