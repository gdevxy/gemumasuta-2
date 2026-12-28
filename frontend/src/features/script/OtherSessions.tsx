import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Id, SessionCard } from '@/api/contract'
import { useCreateSession, useRemoveSession } from '@/api/script'
import { useStory } from '@/app/story'
import { Button, Dialog, ErrorNote, IconButton, SectionTitle, StoryText } from '@/ui'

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
      <ol className="mt-3 rounded-panel bg-panel">
        {sessions.map((session) => (
          <li key={session.id} className="flex items-center gap-3 border-b border-line py-1 pr-1.5 pl-4.5 last:border-0">
            <span className="w-7 font-display text-heading text-mute">{session.number}</span>
            {session.id === currentId ? (
              <span className="min-w-0 flex-1 font-bold" aria-current="page">
                <StoryText or="Untitled session">{session.title}</StoryText>
              </span>
            ) : (
              <Link to={`/sessions/${session.id}`} className="flex min-h-11 min-w-0 flex-1 items-center font-semibold hover:underline">
                <StoryText or="Untitled session">{session.title}</StoryText>
              </Link>
            )}
            <span className="text-mute max-sm:sr-only">{session.scenes === 1 ? '1 scene' : `${session.scenes} scenes`}</span>
            <IconButton icon="remove" label={`Remove session ${session.number}`} onClick={() => setRemoving(session)} />
          </li>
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
