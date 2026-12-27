import { useRef, useState } from 'react'
import { useAiSources } from '@/api/ai'
import { isAbort } from '@/api/client'
import type { Id, Person } from '@/api/contract'
import { usePaintPortrait, usePortraitDescription, useRemovePortrait, useUploadPortrait } from '@/api/illustration'
import { KeysLink } from '@/app/KeysLink'
import { Busy, Button, ErrorNote, UploadPicture } from '@/ui'
import { CopyDescription } from './CopyDescription'
import { PortraitFrame } from './PortraitFrame'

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
  const start = async () => {
    const controller = new AbortController()
    running.current = controller
    forgetTrouble()
    setStartedAt(Date.now())
    await save()
    if (controller.signal.aborted) return
    paint.mutate({ personId: person.id, signal: controller.signal }, { onSettled: () => setStartedAt(null) })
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
    <div className="flex min-w-0 gap-x-7 gap-y-2.5 max-md:flex-col lg:sticky lg:top-22 lg:flex-col">
      <PortraitFrame person={person} />
      <div className="grid min-w-0 flex-1 content-start gap-2.5">
        {startedAt !== null ? (
          <Busy what="Painting" hint="Everything else can go on." startedAt={startedAt} onStop={stop} />
        ) : (
          <div className="flex min-h-[46px] flex-wrap gap-2.5">
            {!sources.isPending && (
              <>
                {sources.data?.painting && (
                  <Button icon="brush" disabled={undescribed || busy} onClick={() => void start()}>{person.portraitId ? 'Paint again' : 'Paint a portrait'}</Button>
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
            <KeysLink>Paint it with your own key</KeysLink>, or have it made in the Gemini app or ChatGPT and upload it here.
          </p>
        )}
        {undescribed && <p className="text-mute">Describe what they look like first. The portrait is painted from your words.</p>}
        {sources.isError && !sources.data && <ErrorNote error={sources.error} title="We can't tell who paints for you" onRetry={() => void sources.refetch()} />}
        {trouble && startedAt === null && <ErrorNote error={trouble} title="No portrait this time" />}
      </div>
    </div>
  )
}
