import { useRef } from 'react'
import { flushSync } from 'react-dom'
import type { Id } from '@/api/contract'
import { useUploadPicture } from '@/api/illustration'
import { useStory } from '@/app/story'
import { Button, classes, CopyDescription, ErrorNote, FramedPicture, Icon, PictureInput, UploadPicture, useBringPicture, useDroppedFiles, useToast } from '@/ui'

const LANDSCAPE = 16 / 9

interface Props {
  pictureId: Id | null
  /** Set when the server answered without the picture it was given. */
  refused: boolean
  describe: () => Promise<string>
  onPicture: (picture: Id | null) => void
}

/** A picture the game master already has, in place of one of ours. */
export function OwnPicture({ pictureId, refused, describe, onPicture }: Props) {
  const toast = useToast()
  const upload = useUploadPicture(useStory().world.campaign.id)
  const place = useRef<HTMLDivElement>(null)

  /** The button that was pressed goes away with the old picture, so whoever was here goes on at the new one. */
  const show = (picture: Id | null) => {
    const wasHere = place.current?.contains(document.activeElement)
    flushSync(() => onPicture(picture))
    if (wasHere) place.current?.querySelector<HTMLInputElement>('input[type=file]')?.focus()
  }
  const keep = async (picture: Blob) => show(await upload.mutateAsync(picture))
  const remove = () => {
    show(null)
    toast('Your picture is gone from this scene', { undo: () => onPicture(pictureId) })
  }

  return (
    <div ref={place} className="rounded-panel bg-panel p-3 flex flex-wrap items-start gap-x-6 gap-y-3">
      {pictureId ? (
        <>
          <FramedPicture
            pictureId={pictureId} usual={LANDSCAPE} rounded="rounded-[min(var(--round-panel),12px)] shadow-[0_0_0_3px_var(--accent)]"
            className="w-[min(100%,340px,300px*var(--shape))] shrink-0"
          />
          <div className="grid flex-1 basis-60 gap-2.5">
            <p className="flex items-center gap-1.5 font-semibold"><span className="text-known"><Icon name="check" size={19} /></span>Your own picture</p>
            <div className="flex flex-wrap gap-2.5">
              <UploadPicture label="Replace" onPicture={keep} />
              <Button icon="remove" onClick={remove}>Remove</Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <EmptyFrame onPicture={keep} />
          <div className="grid flex-1 basis-60 justify-items-start gap-2.5">
            {refused && <ErrorNote error={null} title="Your picture was not kept" className="w-full p-0!" />}
            <p className="text-pretty text-mute">No picture yet? Have it painted in the Gemini app or ChatGPT from our description, and bring it here.</p>
            <CopyDescription describe={describe} />
          </div>
        </>
      )}
    </div>
  )
}

function EmptyFrame({ onPicture }: { onPicture: (picture: Blob) => Promise<void> }) {
  const frame = useRef<HTMLLabelElement>(null)
  const { busy, bring } = useBringPicture({ onPicture })
  const held = useDroppedFiles(([file]) => { if (!busy) void bring(file) }, frame)
  return (
    <label
      ref={frame}
      className={classes(
        'group relative grid aspect-video w-full max-w-[340px] shrink-0 place-content-center justify-items-center gap-1 overflow-hidden rounded-[min(var(--round-panel),12px)] border-2 border-dashed p-4 text-center transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)',
        held ? 'border-accent bg-soft' : 'border-line',
        busy ? 'cursor-progress' : 'cursor-pointer hover:border-current hover:bg-soft',
      )}
    >
      <PictureInput idle={!busy} onFile={(file) => void bring(file)} />
      <span className="mb-1 grid size-12 place-items-center rounded-full bg-accent text-on-accent transition-transform group-hover:-translate-y-0.5"><Icon name={busy ? 'hourglass' : 'upload'} size={24} /></span>
      <span aria-live="polite" className="font-display text-heading">{busy ? 'Bringing it in' : held ? 'Let go here' : 'Your own picture'}</span>
      <span className="text-[15px] text-mute pointer-coarse:hidden">Choose one, or drop it here</span>
      <span className="hidden text-[15px] text-mute pointer-coarse:inline">Choose one from this device</span>
      {busy && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 bg-soft"><span className="block h-full w-1/4 animate-[working_1.8s_ease-in-out_infinite_alternate] bg-accent" /></span>}
    </label>
  )
}
