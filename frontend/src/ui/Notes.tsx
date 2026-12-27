import type { ReactNode } from 'react'
import { explain } from '@/api/client'
import { classes } from './classes'
import { Button } from './Button'

export function ErrorNote({
  error,
  title = "That didn't work",
  onRetry,
  className,
}: {
  error: unknown
  title?: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div role="alert" className={classes('flex flex-wrap items-center gap-x-5 gap-y-3 rounded-panel bg-panel p-4.5', className)}>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-bold text-warn">{title}</p>
        <p>{explain(error)}</p>
      </div>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function EmptyState({ title, as: Title = 'h2', children, action }: { title: string; as?: 'h1' | 'h2'; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="max-w-[680px] rounded-panel bg-panel p-6 sm:p-8">
      <Title className="font-display text-title">{title}</Title>
      {children && <div className="mt-3 text-lg text-mute">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap gap-2.5">{action}</div>}
    </div>
  )
}
