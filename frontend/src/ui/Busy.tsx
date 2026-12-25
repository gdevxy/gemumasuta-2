import { useEffect, useState } from 'react'
import { Button } from './Button'

const elapsedText = (seconds: number) =>
  seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`

function useSecondsSince(startedAt: number) {
  const [now, setNow] = useState(startedAt)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return Math.max(0, Math.floor((now - startedAt) / 1000))
}

/** Work that takes a while: what is happening, for how long already, and a way out. */
export function Busy({
  what,
  hint,
  startedAt,
  onStop,
}: {
  what: string
  hint?: string
  startedAt: number
  onStop?: () => void
}) {
  const seconds = useSecondsSince(startedAt)
  return (
    <div className="relative flex flex-wrap items-center gap-x-5 gap-y-3 overflow-hidden rounded-panel bg-panel p-4.5 pb-6">
      <div className="min-w-0 flex-1 basis-56">
        <p role="status" className="font-display text-heading">
          {what}
        </p>
        <p className="mt-1 text-mute">
          <span className="text-ink tabular-nums">{elapsedText(seconds)}</span> so far. {hint}
        </p>
      </div>
      {onStop && <Button onClick={onStop}>Stop</Button>}
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 bg-soft">
        <span className="block h-full w-1/4 animate-[working_1.8s_ease-in-out_infinite_alternate] bg-accent" />
      </span>
    </div>
  )
}
