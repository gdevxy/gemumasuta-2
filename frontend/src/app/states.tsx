import { useRouteError } from 'react-router'
import { hasStatus } from '@/api/client'
import { ButtonLink, EmptyState, ErrorNote } from '@/ui'

export function Loading() {
  return (
    <div role="status" className="gutter grid min-h-[60vh] animate-[fade_.3s_.4s_both] content-center">
      <p className="font-display text-title text-mute">One moment</p>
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
