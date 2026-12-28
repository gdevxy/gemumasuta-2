import { type ReactNode, useLayoutEffect, useRef } from 'react'
import type { CampaignCard, Id, LastPlayed } from '@/api/contract'
import { classes, Icon } from '@/ui'
import { StoryCard, type StoryActions, type StorySize } from './StoryCard'

interface Props extends StoryActions {
  stories: CampaignCard[]
  evenings: LastPlayed[]
  size: StorySize
}

/** Pinned stories stand before the others. */
export function Shelf({ stories, evenings, size, ...actions }: Props) {
  const pinned = stories.filter((story) => story.pinned)
  const others = stories.filter((story) => !story.pinned)
  const group = { evenings, size, ...actions }
  return (
    <div className="grid gap-9 empty:hidden">
      {pinned.length > 0 && <Group {...group} stories={pinned} heading={<><Icon name="pin" size={26} />Pinned</>} />}
      {others.length > 0 && <Group {...group} stories={others} heading={pinned.length > 0 && 'The others'} />}
    </div>
  )
}

function Group({ stories, evenings, size, heading, ...actions }: Props & { heading: ReactNode }) {
  const oneTooMany = size !== 'compact' && stories.length % 2 === 1
  return (
    <section>
      {heading ? <h2 className="mb-3 flex items-center gap-2.5 font-display text-title">{heading}</h2> : <h2 className="sr-only">All of them</h2>}
      <div className={classes('grid gap-2.5', size === 'compact' ? 'grid-cols-[repeat(auto-fill,minmax(min(100%,310px),1fr))]' : 'md:grid-cols-2')}>
        {stories.map((story, index) => (
          <StoryCard key={story.id} story={story} size={size} wide={oneTooMany && index === 0}
            playedAt={evenings.find(({ campaignId }) => campaignId === story.id)?.at ?? null} {...actions} />
        ))}
      </div>
    </section>
  )
}

/** A story that is pinned moves to another place, and the focus goes with it. Call the answer before it moves. */
export function useFocusOnPin(stories: CampaignCard[] | undefined) {
  const moved = useRef<Id | null>(null)
  useLayoutEffect(() => {
    if (moved.current === null) return
    document.querySelector<HTMLElement>(`[data-pin="${CSS.escape(moved.current)}"]`)?.focus({ preventScroll: true })
    moved.current = null
  }, [stories])
  return (id: Id) => { moved.current = id }
}
