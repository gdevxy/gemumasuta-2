import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Id, SessionCard } from '@/api/contract'
import { useCreateSession, useRemoveSession } from '@/api/script'
import { useStory } from '@/app/story'
import { Button, classes, Dialog, ErrorNote, Icon, IconButton, SectionTitle, StoryText } from '@/ui'

const EMPTY_SESSION = { title: 'Next session', recap: '', opening: '', timeline: [], scenes: [] }

export function OtherSessions({ campaignId, currentId }: { campaignId: Id; currentId: Id }) {
  const { sessions } = useStory()
  const createSession = useCreateSession()
  const navigate = useNavigate()
  const [removing, setRemoving] = useState<SessionCard | null>(null)

  const add = () =>
    createSession.mutate({ campaignId, session: EMPTY_SESSION }, { onSuccess: ({ id }) => navigate(`/sessions/${id}`) })

  return (
    <div className="min-w-0 wrap-anywhere">
      <SectionTitle icon="calendar">Sessions</SectionTitle>
      <ol className="mt-3 grid gap-1 rounded-panel bg-panel p-1.5">
        {sessions.map((session) => (
          <Row key={session.id} session={session} open={session.id === currentId} onRemove={() => setRemoving(session)} />
        ))}
      </ol>
      <Button icon="add" className="mt-3" onClick={add} disabled={createSession.isPending}>
        Add a session
      </Button>
      {createSession.isError && <ErrorNote error={createSession.error} className="mt-3" />}
      {removing && (
        <RemoveSession
          campaignId={campaignId}
          session={removing}
          onClose={() => setRemoving(null)}
          onRemoved={() => {
            setRemoving(null)
            if (removing.id === currentId) void navigate(sessions.length > 1 ? `/campaigns/${campaignId}` : `/campaigns/${campaignId}/people`)
          }}
        />
      )}
    </div>
  )
}

const ROW = 'flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-[inherit] py-1.5 pl-3 leading-tight'

function Row({ session: { id, number, title, scenes }, open, onRemove }: { session: SessionCard; open: boolean; onRemove: () => void }) {
  const words = (
    <>
      <span className={classes('w-7 shrink-0 text-center font-display text-heading', !open && 'text-mute')}>{number}</span>
      <span className="min-w-0 flex-1">
        <span className={open ? 'font-bold' : 'font-semibold'}><StoryText or="Untitled session">{title}</StoryText></span>
        {open && <span className="mt-1 flex items-center gap-1 text-[15px] font-bold"><Icon name="place" size={18} />You are here</span>}
      </span>
      <span className={classes('shrink-0 max-sm:sr-only', !open && 'text-mute')}>{scenes === 1 ? '1 scene' : `${scenes} scenes`}</span>
    </>
  )
  return (
    <li className={classes('flex items-center gap-1 rounded-[min(var(--round-panel),16px)] pr-1 transition-colors', open ? 'bg-accent text-on-accent' : 'has-[a:hover]:bg-soft-strong')}>
      {open ? <span aria-current="page" className={ROW}>{words}</span> : (
        <Link to={`/sessions/${id}`} className={classes(ROW, 'group/session')}>
          {words}
          <span className="shrink-0 text-mute transition-[translate,color] group-hover/session:translate-x-1 group-hover/session:text-ink"><Icon name="forward" /></span>
        </Link>
      )}
      <IconButton icon="remove" label={`Remove session ${number}`} onClick={onRemove} className={classes(open && 'text-on-accent! enabled:hover:bg-accent-strong!')} />
    </li>
  )
}

function RemoveSession({
  campaignId,
  session,
  onClose,
  onRemoved,
}: {
  campaignId: Id
  session: SessionCard
  onClose: () => void
  onRemoved: () => void
}) {
  const removeSession = useRemoveSession(campaignId)
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Remove ${session.title || 'this session'}?`}
      actions={
        <>
          <Button look="go" disabled={removeSession.isPending} onClick={() => removeSession.mutate(session.id, { onSuccess: onRemoved })}>
            Remove it
          </Button>
          <Button onClick={onClose}>Keep it</Button>
        </>
      }
    >
      <p>Its scenes go with it, and what was played. People and secrets stay. This can't be undone.</p>
      {removeSession.isError && <ErrorNote error={removeSession.error} className="mt-4 p-0!" />}
    </Dialog>
  )
}
