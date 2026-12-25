import { useRef, useState } from 'react'
import { isAbort } from '@/api/client'
import type { Id, Person } from '@/api/contract'
import { usePaintPortrait, useRemovePortrait } from '@/api/illustration'
import { Busy, Button, ErrorNote, Portrait } from '@/ui'

export function PortraitStudio({ campaignId, person, beforePainting }: { campaignId: Id; person: Person; beforePainting: () => Promise<void> }) {
  const paint = usePaintPortrait(campaignId)
  const removePortrait = useRemovePortrait(campaignId)
  const running = useRef<AbortController | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)

  const start = async () => {
    const controller = new AbortController()
    running.current = controller
    setStartedAt(Date.now())
    await beforePainting()
    if (controller.signal.aborted) return
    paint.mutate({ personId: person.id, signal: controller.signal }, { onSettled: () => setStartedAt(null) })
  }
  const stop = () => {
    running.current?.abort()
    setStartedAt(null)
  }

  const trouble = [paint.error, removePortrait.error].find((error) => error && !isAbort(error))

  return (
    <div className="grid gap-2.5 lg:sticky lg:top-22">
      <Portrait person={person} className="h-[clamp(260px,46vh,360px)] w-full lg:aspect-[3/4] lg:h-auto lg:max-h-[calc(100vh-190px)]" />
      {startedAt !== null ? (
        <Busy what="Painting" hint="Everything else can go on." startedAt={startedAt} onStop={stop} />
      ) : (
        <div className="flex flex-wrap gap-2.5">
          <Button icon="brush" onClick={() => void start()} disabled={!person.look.trim() || removePortrait.isPending}>
            {person.portraitId ? 'Paint again' : 'Paint a portrait'}
          </Button>
          {person.portraitId && (
            <Button icon="remove" onClick={() => removePortrait.mutate(person.id)} disabled={removePortrait.isPending}>
              Remove
            </Button>
          )}
        </div>
      )}
      {!person.look.trim() && <p className="text-mute">Describe what they look like first. The portrait is painted from your words.</p>}
      {trouble && startedAt === null && <ErrorNote error={trouble} title="No portrait this time" />}
    </div>
  )
}
