import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { Link, type LinkProps } from 'react-router'
import { classes } from './classes'
import { Icon, type IconName } from './Icon'

export type ButtonLook = 'go' | 'plain' | 'quiet'

const BASE =
  'inline-flex min-h-[46px] items-center justify-center gap-2 rounded-control px-5 py-2.5 text-center font-bold leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-55'

const LOOKS: Record<ButtonLook, string> = {
  go: 'bg-accent text-on-accent enabled:hover:bg-accent-strong [a&]:hover:bg-accent-strong',
  plain: 'bg-soft text-ink enabled:hover:bg-soft-strong [a&]:hover:bg-soft-strong',
  quiet: 'text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-current',
}

interface Appearance {
  look?: ButtonLook
  icon?: IconName
  children: ReactNode
}

type ButtonProps = Appearance & ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }

export function Button({ look = 'plain', icon, children, className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={classes(BASE, LOOKS[look], className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}

export function ButtonLink({ look = 'plain', icon, children, className, ...rest }: Appearance & LinkProps) {
  return (
    <Link className={classes(BASE, LOOKS[look], className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  )
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> & {
  icon: IconName
  /** Read by screen readers and shown on hover. */
  label: string
  filled?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({ icon, label, filled = false, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={classes(
        'inline-grid size-11 shrink-0 place-items-center rounded-control transition-colors disabled:cursor-not-allowed disabled:opacity-35',
        filled ? 'bg-soft enabled:hover:bg-soft-strong' : 'text-mute enabled:hover:bg-soft enabled:hover:text-ink',
        className,
      )}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  )
}
