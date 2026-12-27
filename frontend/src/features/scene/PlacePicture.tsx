import type { BattleMap, Id } from '@/api/contract'
import { useUploadPicture } from '@/api/illustration'
import { useStory } from '@/app/story'
import { Button, UploadPicture } from '@/ui'

/** A map the game master already has, in place of the drawn floor. */
export function PlacePicture({ map, onChange }: { map: BattleMap; onChange: (picture: Id | null) => void }) {
  const { world } = useStory()
  const upload = useUploadPicture(world.campaign.id)

  if (map.pictureId) return <div>
    <Button icon="remove" className="justify-self-start" onClick={() => onChange(null)}>Remove your picture</Button>
    <p className="mt-1.5 text-[15px] text-mute">The map keeps its size while your picture lies under it.</p>
  </div>
  return (
    <div>
      <UploadPicture label="Use your own map picture" proportions={map} onPicture={async (picture) => onChange(await upload.mutateAsync(picture))} />
      <p className="mt-1.5 text-[15px] text-mute">It lies under everything and is cut to {map.width} by {map.height}.</p>
    </div>
  )
}
