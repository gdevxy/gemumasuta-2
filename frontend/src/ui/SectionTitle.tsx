import type { ReactNode } from 'react'
import { classes } from './classes'
import { Icon, type IconName } from './Icon'

interface Props {
  /** Stands for the same thing on every screen. */
  icon: IconName
  id?: string
  as?: 'h2' | 'h3' | 'h4'
  className?: string
  children: ReactNode
}

export function SectionTitle({ icon, id, as: Title = 'h2', className = 'font-display text-title', children }: Props) {
  return (
    <Title id={id} className={classes('flex items-center gap-[.36em]', className)}>
      <span className="shrink-0 text-mute [&>svg]:size-[max(20px,.72em)]"><Icon name={icon} /></span>
      <span className="min-w-0">{children}</span>
    </Title>
  )
}
