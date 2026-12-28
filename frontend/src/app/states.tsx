import { useRouteError } from 'react-router'
import { hasStatus } from '@/api/client'
import { ButtonLink, EmptyState, ErrorNote } from '@/ui'
import { BurningMark } from '@/ui/BurningMark'
import { useLandingHold } from './landing/leaving'

export function Loading() {
  useLandingHold()
  return (
    <div role="status" className="gutter grid min-h-[60vh] animate-[fade_.3s_.4s_both] place-content-center justify-items-center gap-4">
      <BurningMark className="size-[clamp(120px,22vmin,176px)] [--after:.4s] [--ember-scale:.32]" />
      <p className="font-display text-heading text-mute">One moment</p>
    </div>
  )
}

export function Trouble({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <main className="gutter grid min-h-[60vh] content-center gap-4">
      {hasStatus(error, 404) ? (
        <EmptyState title="This isn't here any more" action={<ButtonLink to="/">To your stories</ButtonLink>}>
          It may have been removed, or it belongs to someone else.
        </EmptyState>
      ) : (
        <ErrorNote error={error} title="This page didn't open" onRetry={onRetry} className="max-w-[680px]" />
      )}
    </main>
  )
}

export function BrokenPage() {
  return <Trouble error={useRouteError()} onRetry={() => window.location.reload()} />
}
