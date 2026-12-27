import { explain } from '@/api/client'
import { usePinning, usePins } from '@/api/books'
import type { Id } from '@/api/contract'
import { classes, Icon, useToast } from '@/ui'

/** Keeps a page at hand in a story, or puts it away again. */
export function PinPage({ campaignId, bookId, page, title }: { campaignId: Id; bookId: Id; page: number; title: string }) {
  const pins = usePins(campaignId)
  const { pin, unpin } = usePinning(campaignId)
  const toast = useToast()
  const pinned = pins.data?.find((one) => one.bookId === bookId && one.page === page)
  const busy = pin.isPending || unpin.isPending || pins.isPending
  const onError = (error: unknown) => toast(`That didn't work. ${explain(error)}`)
  const change = () => {
    if (busy) return
    if (pinned) unpin.mutate(pinned.id, { onError, onSuccess: () => toast('No longer at hand') })
    else pin.mutate({ bookId, page, title }, { onError, onSuccess: () => toast(`At hand in this story: ${title}`) })
  }
  return (
    <button type="button" aria-pressed={pinned !== undefined} onClick={change} aria-label="Keep this page at hand" title={pinned ? 'Kept at hand in this story' : 'Keep this page at hand in the story'}
      className={classes('grid size-11 shrink-0 place-items-center rounded-control transition-colors', pinned ? 'bg-known text-sheet' : 'text-mute hover:bg-soft hover:text-ink')}>
      <Icon name="pin" />
    </button>
  )
}
