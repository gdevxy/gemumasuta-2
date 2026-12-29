import { useNavigate } from 'react-router'
import type { Id, Session, SessionHead } from '@/api/contract'
import { useEvening, useStartEvening } from '@/api/play'
import { useCurrentSession, useStory } from '@/app/story'
import { StoryMusic } from '@/features/music'
import { useRemoval, useSavers, useSessionEditor } from '@/editing'
import { faceOf } from '@/faces'
import { Backdrop, Button, EditableText, ErrorNote, SectionTitle } from '@/ui'
import { AboutTheStory } from './AboutTheStory'
import { Facts } from './Facts'
import { Gaps } from './Gaps'
import { OtherSessions } from './OtherSessions'
import { SceneBoard } from './SceneBoard'
import { SecretsTable } from './SecretsTable'
import { Timeline } from './Timeline'

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

export function ScriptPage() {
  const session = useCurrentSession()
  return <Script key={session.id} session={session} />
}

function inOrder(session: Session, { sceneOrder }: SessionHead, isRemoved: (id: Id) => boolean) {
  const position = (id: Id) => {
    const index = sceneOrder.indexOf(id)
    return index < 0 ? sceneOrder.length : index
  }
  return session.scenes.filter(({ id }) => !isRemoved(id)).sort((one, other) => position(one.id) - position(other.id))
}

function Script({ session }: { session: Session }) {
  const { world } = useStory()
  const editor = useSessionEditor(session)
  const { isRemoved } = useRemoval()
  const { value: head, change } = editor
  const scenes = inOrder(session, head, isRemoved)
  const secrets = world.secrets.filter(({ id }) => !isRemoved(id))

  return (
    <main className="gutter flex-1 pb-20">
      <Backdrop mood={faceOf(world.campaign.game).covers[0]} />
      <header className="hero">
        <p className="mb-1.5 text-lg">Session {NUMBERS[session.number] ?? session.number}</p>
        <h1 className="sr-only">{head.title || 'Untitled session'}</h1>
        <EditableText
          singleLine
          label="Title of the session"
          value={head.title}
          onChange={(title) => change({ title })}
          className="font-display text-hero"
        />
        <StartTheEvening sessionId={session.id} ready={scenes.length > 0} />
      </header>

      <SceneBoard session={session} scenes={scenes} onReorder={(sceneOrder) => change({ sceneOrder })} />

      <div className="mt-14 grid items-start gap-x-[4vw] gap-y-12 lg:grid-cols-2">
        <div className="grid min-w-0 gap-12">
          <Opening head={head} first={session.number === 1} onChange={change} />
          <SecretsTable campaignId={world.campaign.id} secrets={secrets} scenes={scenes} sessionId={session.id} />
        </div>
        <div className="grid min-w-0 gap-12">
          <Timeline hours={head.timeline} onChange={(timeline) => change({ timeline })} />
          <Gaps sessionId={session.id} campaignId={world.campaign.id} />
          <StoryMusic campaign={world.campaign} sessionId={session.id} />
          <Facts campaignId={world.campaign.id} facts={world.facts} />
        </div>
        <OtherSessions campaignId={world.campaign.id} currentId={session.id} />
        <AboutTheStory campaign={world.campaign} />
      </div>
    </main>
  )
}

function StartTheEvening({ sessionId, ready }: { sessionId: Id; ready: boolean }) {
  const { data: evening } = useEvening(sessionId)
  const start = useStartEvening(sessionId)
  const savers = useSavers()
  const navigate = useNavigate()
  const open = async () => {
    await savers.flush()
    start.mutate(undefined, { onSuccess: () => navigate(`/sessions/${sessionId}/play`) })
  }
  return (
    <div className="mt-6 grid justify-items-start gap-4">
      <Button look={ready ? 'go' : 'plain'} icon="play" className="min-h-14 px-7 text-lg" onClick={() => void open()} disabled={start.isPending}>
        {evening ? 'Go on with the session' : 'Start the session'}
      </Button>
      {start.isError && <ErrorNote error={start.error} title="The session didn't start" />}
    </div>
  )
}

function Opening({ head, first, onChange }: { head: SessionHead; first: boolean; onChange: (patch: Partial<SessionHead>) => void }) {
  return (
    <div className="grid content-start gap-7">
      {(!first || head.recap) && (
        <div>
          <SectionTitle icon="undo" className="mb-2.5 font-display text-title">Last time</SectionTitle>
          <div className="read-out rounded-panel bg-panel p-5 sm:p-6">
            <EditableText
              label="What happened last time"
              placeholder="What the players should remember, ready to read aloud"
              value={head.recap}
              onChange={(recap) => onChange({ recap })}
              className="text-read"
            />
          </div>
        </div>
      )}
      <div>
        <SectionTitle icon="voice" className="mb-2.5 font-display text-title">How the session opens</SectionTitle>
        <div className="read-out rounded-panel bg-panel p-5 sm:p-6">
          <EditableText
            label="How the session opens"
            placeholder="The first words you read when everyone is sitting down"
            value={head.opening}
            onChange={(opening) => onChange({ opening })}
            className="text-read"
          />
        </div>
      </div>
    </div>
  )
}
