import { useLastPlayed } from '@/api/play'
import { useCampaigns } from '@/api/world'
import { useLandingHold } from '@/app/landing/leaving'
import { PageBar } from '@/app/PageBar'
import { WaitingForYou } from '@/features/suggestion/WaitingForYou'
import { Backdrop, ButtonLink, ErrorNote } from '@/ui'
import { Coffee } from './Coffee'
import { FirstStory } from './FirstStory'
import { Samples } from './Samples'
import { Stories } from './Stories'
import { usePatience } from './usePatience'
import { useSearch } from './useSearch'

const ROOM_FOR_LARGE_CARDS = 6

export function LibraryPage() {
  const campaigns = useCampaigns()
  const evenings = useLastPlayed()
  const patience = usePatience(evenings.isPending)
  const searching = useSearch(campaigns.data)
  const waiting = campaigns.isPending || (campaigns.isSuccess && patience === 'waiting')
  const stories = waiting ? undefined : campaigns.data
  const crowded = (stories?.length ?? 0) > ROOM_FOR_LARGE_CARDS
  useLandingHold(waiting)

  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <PageBar home />
      <main className="gutter pb-20">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-[clamp(20px,6vh,64px)] pb-8">
          <h1 className="font-display text-hero">Your stories</h1>
          {stories && stories.length > 0 && (
            <ButtonLink to="/new" look="go" icon="add" className="mb-2 min-h-14 px-7 text-lg">
              New story
            </ButtonLink>
          )}
        </div>
        <WaitingForYou />
        {campaigns.isError && <ErrorNote error={campaigns.error} title="Your stories didn't load" onRetry={() => void campaigns.refetch()} />}
        {waiting && <p role="status" className="text-lg text-mute">Fetching your stories</p>}
        {stories?.length === 0 && <FirstStory />}
        {stories && stories.length > 0 && (
          <Stories stories={stories} evenings={evenings.data ?? []} inTime={patience === 'rewarded'} compact={crowded} searching={searching} />
        )}
        <Samples game={searching.search.game} compact={crowded} />
        {stories && stories.length > 0 && <Coffee />}
      </main>
    </div>
  )
}
