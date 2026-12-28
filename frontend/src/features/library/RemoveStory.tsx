import type { CampaignCard } from '@/api/contract'
import { useRemoveCampaign } from '@/api/world'
import { Button, Dialog, ErrorNote, useToast } from '@/ui'

export function RemoveStory({ campaign, onClose }: { campaign: CampaignCard | null; onClose: () => void }) {
  const removeCampaign = useRemoveCampaign()
  const toast = useToast()
  if (!campaign) return null
  const remove = () =>
    removeCampaign.mutate(campaign.id, {
      onSuccess: () => {
        onClose()
        toast(`${campaign.title || 'The story'} is gone`)
      },
    })
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Remove ${campaign.title || 'this story'}?`}
      actions={
        <>
          <Button look="go" onClick={remove} disabled={removeCampaign.isPending}>
            Remove it
          </Button>
          <Button onClick={onClose}>Keep it</Button>
        </>
      }
    >
      <p>Its people and sessions go with it, with everything that was played. This can't be undone.</p>
      {removeCampaign.isError && <ErrorNote error={removeCampaign.error} className="mt-4 bg-transparent! p-0!" />}
    </Dialog>
  )
}
