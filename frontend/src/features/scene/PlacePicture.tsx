import { useState } from 'react'
import type { BattleMap, Id } from '@/api/contract'
import { explain } from '@/api/client'
import { useUploadPicture } from '@/api/illustration'
import { useStory } from '@/app/story'
import { Button, classes, useToast } from '@/ui'
import { preparePicture } from './picture'

/** A map the game master already has, in place of the drawn floor. */
export function PlacePicture({ map, onChange }: { map: BattleMap; onChange: (picture: Id | null) => void }) {
  const { world } = useStory()
  const upload = useUploadPicture(world.campaign.id)
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const choose = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const picture = await preparePicture(file, map).catch(() => null)
      if (picture) onChange(await upload.mutateAsync(picture))
      else toast("This picture can't be opened. Try a JPEG or a PNG.")
    } catch (error) {
      toast(explain(error))
    } finally {
      setBusy(false)
    }
  }

  if (map.pictureId) return <div>
    <Button icon="remove" className="justify-self-start" onClick={() => onChange(null)}>Remove your picture</Button>
    <p className="mt-1.5 text-[15px] text-mute">The map keeps its size while your picture lies under it.</p>
  </div>
  return (
    <div>
      <label className={classes('inline-flex min-h-11 cursor-pointer items-center rounded-control bg-soft px-5 font-semibold hover:bg-soft-strong has-focus-visible:outline-3 has-focus-visible:outline-(--focus)', busy && 'pointer-events-none opacity-60')}>
        <input type="file" accept="image/*" className="sr-only" disabled={busy}
          onChange={({ target }) => { void choose(target.files?.[0]); target.value = '' }} />
        {busy ? 'Bringing it in' : 'Use your own map picture'}
      </label>
      <p className="mt-1.5 text-[15px] text-mute">It lies under everything and is cut to {map.width} by {map.height}.</p>
    </div>
  )
}
