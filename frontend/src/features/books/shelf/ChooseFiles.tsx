import type { ReactNode } from 'react'
import { classes, Icon, type IconName } from '@/ui'

interface Props {
  onFiles: (files: File[]) => void
  children: ReactNode
  icon?: IconName
  several?: boolean
  look?: 'go' | 'plain'
  className?: string
}

export const ChooseFiles = ({ onFiles, children, icon = 'add', several = true, look = 'plain', className }: Props) => (
  <label className={classes(
    'inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-control px-5 py-2.5 text-center leading-tight font-bold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)',
    look === 'go' ? 'bg-accent text-on-accent hover:bg-accent-strong' : 'bg-soft hover:bg-soft-strong', className,
  )}>
    <input type="file" accept="application/pdf,.pdf" multiple={several} className="sr-only" onChange={({ target }) => {
      onFiles([...(target.files ?? [])])
      target.value = ''
    }} />
    <Icon name={icon} />{children}
  </label>
)
