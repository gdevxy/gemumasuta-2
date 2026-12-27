import { useRef, useState } from 'react'
import { useAiSources } from '@/api/ai'
import { isAbort } from '@/api/client'
import type { AiProvider, Id, Person } from '@/api/contract'
import { usePaintPortrait, usePortraitDescription, useRemovePortrait, useUploadPortrait } from '@/api/illustration'
import { SourcesLink } from '@/app/SourcesLink'
import { Busy, Button, ErrorNote, Portrait, UploadPicture } from '@/ui'
import { CopyDescription } from './CopyDescription'
import { PaintButton } from './PaintButton'

export function PortraitStudio({ campaignId, person, save }: { campaignId: Id; person: Person; save: () => Promise<void> }) {
  const sources = useAiSources()
  const paint = usePaintPortrait(campaignId)
  const upload = useUploadPortrait(campaignId)
  const describe = usePortraitDescription(campaignId)
  const removePortrait = useRemovePortrait(campaignId)
  const running = useRef<AbortController | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [bringing, setBringing] = useState(false)

  const forgetTrouble = () => {
    paint.reset()
    removePortrait.reset()
  }
  const start = async (provider?: AiProvider) => {
    const controller = new AbortController()
    running.current = controller
    forgetTrouble()
    setStartedAt(Date.now())
    await save()
    if (controller.signal.aborted) return
    paint.mutate({ personId: person.id, with: provider, signal: controller.signal }, { onSettled: () => setStartedAt(null) })
  }
  const stop = () => {
    running.current?.abort()
    setStartedAt(null)
  }
  const bring = async (picture: Blob) => {
    forgetTrouble()
    await save()
    await upload.mutateAsync({ personId: person.id, picture })
  }
  const remove = () => {
    forgetTrouble()
    removePortrait.mutate(person.id)
  }
  const description = async () => {
    await save()
    return describe(person.id)
  }

  const undescribed = !person.look.trim()
  const busy = bringing || removePortrait.isPending
  const keyless = sources.data?.painting === null
  const trouble = [paint.error, removePortrait.error].find((error) => error && !isAbort(error))

  return (
    <div className="grid gap-2.5 lg:sticky lg:top-22">
      <Portrait whole person={person} className="h-[clamp(260px,46vh,360px)] w-full lg:aspect-[3/4] lg:h-auto lg:max-h-[calc(100vh-190px)]" />
      {startedAt !== null ? (
        <Busy what="Painting" hint="Everything else can go on." startedAt={startedAt} onStop={stop} />
      ) : (
        <div className="flex min-h-[46px] flex-wrap gap-2.5">
          {!sources.isPending && (
            <>
              {sources.data?.painting && (
                <PaintButton sources={sources.data} label={person.portraitId ? 'Paint again' : 'Paint a portrait'} disabled={undescribed || busy} onPaint={(provider) => void start(provider)} />
              )}
              <UploadPicture label="Upload a picture" disabled={removePortrait.isPending} onPicture={bring} onBusy={setBringing} />
              {keyless && <CopyDescription disabled={undescribed} describe={description} />}
              {person.portraitId && <Button icon="remove" onClick={remove} disabled={busy}>Remove</Button>}
            </>
          )}
        </div>
      )}
      {keyless && (
        <p className="text-pretty text-mute">
          <SourcesLink>Paint it with your own key</SourcesLink>, or have it made in the Gemini app or ChatGPT and upload it here.
        </p>
      )}
      {undescribed && <p className="text-mute">Describe what they look like first. The portrait is painted from your words.</p>}
      {sources.isError && !sources.data && <ErrorNote error={sources.error} title="We can't tell who paints for you" onRetry={() => void sources.refetch()} />}
      {trouble && startedAt === null && <ErrorNote error={trouble} title="No portrait this time" />}
    </div>
  )
}
