import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { CampaignCard, Sample } from '@/api/contract'
import { useMe, useSignOut } from '@/api/identity'
import { useCopySample, useSamples } from '@/api/samples'
import { useCampaigns, useRemoveCampaign } from '@/api/world'
import { useSavers } from '@/editing'
import { WaitingForYou } from '@/features/suggestion/WaitingForYou'
import { Backdrop, Button, ButtonLink, classes, Dialog, ErrorNote, GameFace, IconButton, PictureCard, pick, SceneArt, useToast, worldOf } from '@/ui'

export function LibraryPage() {
  const campaigns = useCampaigns()
  const [removing, setRemoving] = useState<CampaignCard | null>(null)

  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <LibraryBar />
      <main className="gutter pb-20">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-[clamp(20px,6vh,64px)] pb-8">
          <h1 className="font-display text-hero">Your stories</h1>
          {campaigns.data && campaigns.data.length > 0 && (
            <ButtonLink to="/new" look="go" icon="add" className="mb-2 min-h-14 px-7 text-lg">
              New story
            </ButtonLink>
          )}
        </div>
        <WaitingForYou />
        {campaigns.isError && <ErrorNote error={campaigns.error} title="Your stories didn't load" onRetry={() => void campaigns.refetch()} />}
        {campaigns.isPending && <p role="status" className="text-lg text-mute">Fetching your stories</p>}
        {campaigns.data?.length === 0 && <FirstStory />}
        {campaigns.data && campaigns.data.length > 0 && <Shelf campaigns={campaigns.data} onRemove={setRemoving} />}
        <Samples />
        <p className="mt-14"><Link to="/credits" className="inline-flex min-h-11 items-center text-mute underline underline-offset-4 hover:text-ink">Credits</Link></p>
      </main>
      <RemoveStory campaign={removing} onClose={() => setRemoving(null)} />
    </div>
  )
}

function LibraryBar() {
  const { data: me } = useMe()
  const savers = useSavers()
  const signOut = useSignOut()
  const leave = async () => {
    await savers.flush()
    signOut.mutate()
  }
  return (
    <header className="gutter flex min-h-[66px] flex-wrap items-center gap-x-4 max-sm:pt-2.5 sm:gap-x-6">
      <span className="flex-1 font-display text-[27px]">Gemumasuta</span>
      <ButtonLink to="/connect" look="quiet" className="px-0! max-sm:order-last max-sm:w-full max-sm:justify-start">
        Connect your assistant
      </ButtonLink>
      <span className="truncate text-mute max-sm:max-w-[40%]">{me?.name}</span>
      <Button look="quiet" className="px-0!" onClick={() => void leave()} disabled={signOut.isPending}>
        Sign out
      </Button>
    </header>
  )
}

function FirstStory() {
  return (
    <section className="grid gap-6 bg-panel p-6 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-end">
      <div>
        <h2 className="font-display text-[clamp(34px,4vw,60px)]">Start with one idea</h2>
        <p className="mt-3 max-w-[620px] text-read text-mute">
          One sentence is enough. You get five questions, and then a whole evening to read, change and make your own.
        </p>
      </div>
      <ButtonLink to="/new" look="go" icon="add" className="min-h-14 justify-self-start px-7 text-lg">
        New story
      </ButtonLink>
    </section>
  )
}

function Shelf({ campaigns, onRemove }: { campaigns: CampaignCard[]; onRemove: (campaign: CampaignCard) => void }) {
  const odd = campaigns.length % 2 === 1
  return (
    <div className="grid gap-2.5 md:grid-cols-2">
      {campaigns.map((campaign, index) => {
        const wide = odd && index === 0
        return (
          <GameFace key={campaign.id} game={campaign.game} className={classes('grid', wide && 'md:col-span-2')}>
            <PictureCard
              to={`/campaigns/${campaign.id}`}
              art={<SceneArt mood={pick(worldOf(campaign.game).covers, campaign.title)} seed={campaign.id} />}
              title={campaign.title || 'Untitled story'}
              titleClass="text-[clamp(34px,3.6vw,56px)]"
              className="min-h-[clamp(380px,56vh,520px)]"
              actions={<IconButton icon="remove" label={`Remove ${campaign.title}`} className="bg-sheet! text-ink!" onClick={() => onRemove(campaign)} />}
            >
              <p className={classes('mt-2 line-clamp-3 text-[19px] leading-snug', wide ? 'max-w-[860px]' : 'max-w-[600px]')}>{campaign.premise}</p>
              <p className="mt-2 text-mute">{campaign.people === 1 ? '1 person' : `${campaign.people} people`}</p>
            </PictureCard>
          </GameFace>
        )
      })}
    </div>
  )
}

function Samples() {
  const samples = useSamples()
  const copySample = useCopySample()
  const navigate = useNavigate()

  const open = (sample: Sample) => copySample.mutate(sample.key, { onSuccess: ({ sessionId }) => navigate(`/sessions/${sessionId}`) })

  if (samples.isError) return <ErrorNote error={samples.error} title="The ready-made stories didn't load" onRetry={() => void samples.refetch()} className="mt-14" />
  if (!samples.data?.length) return null
  return (
    <section className="mt-14">
      <h2 className="font-display text-title">Ready to play tonight</h2>
      <p className="mt-1 mb-5 text-mute">Complete stories. Opening one gives you your own copy to change.</p>
      {copySample.isError && <ErrorNote error={copySample.error} className="mb-4" />}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {samples.data.map((sample) => {
          const opening = copySample.isPending && copySample.variables === sample.key
          return (
            <GameFace key={sample.key} game={sample.game} className="grid">
              <PictureCard
                onOpen={() => copySample.isPending || open(sample)}
                art={<SceneArt mood={worldOf(sample.game).work} seed={sample.key} />}
                title={sample.title}
                className="min-h-[340px]"
              >
                <p className="mt-1.5">{opening ? 'Making your copy' : sample.line}</p>
              </PictureCard>
            </GameFace>
          )
        })}
      </div>
    </section>
  )
}

function RemoveStory({ campaign, onClose }: { campaign: CampaignCard | null; onClose: () => void }) {
  const removeCampaign = useRemoveCampaign()
  const toast = useToast()
  if (!campaign) return null
  const remove = () =>
    removeCampaign.mutate(campaign.id, {
      onSuccess: () => {
        onClose()
        toast(`${campaign.title} is gone`)
      },
    })
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Remove ${campaign.title}?`}
      actions={
        <>
          <Button look="go" onClick={remove} disabled={removeCampaign.isPending}>
            Remove it
          </Button>
          <Button onClick={onClose}>Keep it</Button>
        </>
      }
    >
      <p>Its people, sessions and evenings go with it. This can't be undone.</p>
      {removeCampaign.isError && <ErrorNote error={removeCampaign.error} className="mt-4 px-0!" />}
    </Dialog>
  )
}
