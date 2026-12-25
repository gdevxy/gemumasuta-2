import { useNavigate } from 'react-router'
import type { Id, Session, SessionHead } from '@/api/contract'
import { useEvening, useStartEvening } from '@/api/play'
import { useCurrentSession, useStory } from '@/app/story'
import { useRemoval, useSavers, useSessionEditor } from '@/editing'
import { Backdrop, Button, EditableText, ErrorNote } from '@/ui'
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
      <Backdrop mood="SKYLINE" />
      <header className="max-w-[900px] pt-[clamp(28px,11vh,110px)] pb-7">
        <p className="text-lg">Session {NUMBERS[session.number] ?? session.number}</p>
        <h1 className="sr-only">{head.title || 'Untitled session'}</h1>
        <EditableText
          singleLine
          label="Title of the session"
          value={head.title}
          onChange={(title) => change({ title })}
          className="font-display text-hero"
        />
        <StartTheEvening sessionId={session.id} />
      </header>

      <SceneBoard session={session} scenes={scenes} onReorder={(sceneOrder) => change({ sceneOrder })} />

      <section className="mt-14 grid gap-x-[4vw] gap-y-10 lg:grid-cols-2">
        <Opening head={head} first={session.number === 1} onChange={change} />
        <Timeline hours={head.timeline} onChange={(timeline) => change({ timeline })} />
      </section>

      <section className="mt-14 grid gap-x-[4vw] gap-y-12 lg:grid-cols-2">
        <SecretsTable campaignId={world.campaign.id} secrets={secrets} scenes={scenes} sessionId={session.id} />
        <div className="grid content-start gap-12">
          <Gaps sessionId={session.id} campaignId={world.campaign.id} />
          <Facts campaignId={world.campaign.id} facts={world.facts} />
        </div>
      </section>

      <section className="mt-14 grid gap-x-[4vw] gap-y-12 lg:grid-cols-2">
        <OtherSessions campaignId={world.campaign.id} currentId={session.id} />
        <AboutTheStory campaign={world.campaign} />
      </section>
    </main>
  )
}

function StartTheEvening({ sessionId }: { sessionId: Id }) {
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
      <Button look="go" className="min-h-14 px-7 text-lg" onClick={() => void open()} disabled={start.isPending}>
        {evening ? 'Go on with the evening' : 'Start the evening'}
      </Button>
      {start.isError && <ErrorNote error={start.error} title="The evening didn't start" />}
    </div>
  )
}

function Opening({ head, first, onChange }: { head: SessionHead; first: boolean; onChange: (patch: Partial<SessionHead>) => void }) {
  return (
    <div className="grid content-start gap-7">
      {(!first || head.recap) && (
        <div>
          <h2 className="mb-2.5 font-display text-title">Last time</h2>
          <div className="rounded-panel bg-panel p-5 sm:p-6">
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
        <h2 className="mb-2.5 font-display text-title">How the evening opens</h2>
        <div className="rounded-panel bg-panel p-5 sm:p-6">
          <EditableText
            label="How the evening opens"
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
