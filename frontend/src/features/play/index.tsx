import { useEvening, useStartEvening } from '@/api/play'
import { Loading, Trouble } from '@/app/states'
import { useCurrentSession } from '@/app/story'
import { useMapAhead } from '@/battleground'
import { Backdrop, Button, ButtonLink, EmptyState, ErrorNote, StoryText } from '@/ui'
import { RunningEvening } from './RunningEvening'
import './play.css'

export const PlayPage = () => {
  const session = useCurrentSession()
  const evening = useEvening(session.id)
  const start = useStartEvening(session.id)
  useMapAhead()

  if (evening.isError && evening.data === undefined) return <Trouble error={evening.error} onRetry={() => void evening.refetch()} />
  if (evening.isPending) return <Loading />
  if (evening.data) return <RunningEvening key={evening.data.id} evening={evening.data} />
  if (session.scenes.length === 0) {
    return <main className="gutter grid flex-1 content-center py-10">
      <EmptyState title="There is no scene to play yet" action={<ButtonLink look="go" to={`/sessions/${session.id}`}>To the script</ButtonLink>}>
        Write a first scene, and the session can begin.
      </EmptyState>
    </main>
  }
  return (
    <>
      <Backdrop mood={session.scenes[0]?.mood} atmosphere={session.scenes[0]?.atmosphere} pictureId={session.scenes[0]?.pictureId} seed={session.scenes[0]?.id} />
      <main className="gutter grid flex-1 content-end gap-6 pt-[30dvh] pb-[12dvh]">
        <header className="play-title">
          <h1 className="font-display text-hero"><StoryText>{session.title}</StoryText></h1>
          <p className="mt-2 text-lg">Everyone at the table? Your place, what happens and what they learn are kept as you play.</p>
        </header>
        {start.isError && <ErrorNote error={start.error} title="The session did not start" className="max-w-[680px]" />}
        <Button look="go" icon="play" className="min-h-15 justify-self-start px-8! text-xl" disabled={start.isPending} onClick={() => start.mutate()}>Start the session</Button>
      </main>
    </>
  )
}
