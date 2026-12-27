import { useState } from 'react'
import { type Gap, useGaps } from '@/api/assistant'
import type { Id } from '@/api/contract'
import { useAddFact } from '@/api/world'
import { useSavers } from '@/editing'
import { Busy, Button, ErrorNote, SectionTitle, StoryText, TextArea, useToast } from '@/ui'
import { useWritingHelp } from '@/writing/WritingHelp'

/** Questions the players could ask that the story has no answer to yet. */
export function Gaps({ sessionId, campaignId }: { sessionId: Id; campaignId: Id }) {
  const { available, reason } = useWritingHelp()
  const { draft, error, startedAt, ask, stop } = useGaps()
  const [settled, setSettled] = useState<string[]>([])
  const savers = useSavers()

  const look = async () => {
    await savers.flush()
    setSettled([])
    void ask({ sessionId })
  }
  const open = draft?.gaps.filter(({ question }) => !settled.includes(question)) ?? []

  return (
    <div>
      <SectionTitle icon="question">What could catch you out</SectionTitle>
      <p className="mt-2 text-pretty text-mute">
        {available || startedAt || draft
          ? 'Your story gets read from start to finish, looking for questions it has no answer to.'
          : (reason ?? 'Questions your story has no answer to yet.')}
      </p>
      <div className="mt-4 grid gap-3">
        {startedAt !== null && <Busy what="Reading your story" hint="A long story takes longer." startedAt={startedAt} onStop={stop} />}
        {error !== null && startedAt === null && <ErrorNote error={error} onRetry={() => void look()} />}
        {startedAt === null &&
          open.map((gap) => (
            <OpenQuestion key={gap.question} gap={gap} campaignId={campaignId} onSettled={() => setSettled((done) => [...done, gap.question])} />
          ))}
        {draft && startedAt === null && open.length === 0 && (
          <p className="rounded-panel bg-panel p-4.5">{draft.gaps.length === 0 ? 'Nothing found. Your story holds.' : 'All of them have an answer now.'}</p>
        )}
        {available && startedAt === null && (
          <Button icon="look" className="justify-self-start" onClick={() => void look()}>
            {draft ? 'Look again' : 'Look for holes'}
          </Button>
        )}
      </div>
    </div>
  )
}

function OpenQuestion({ gap, campaignId, onSettled }: { gap: Gap; campaignId: Id; onSettled: () => void }) {
  const [answer, setAnswer] = useState(gap.suggestion)
  const addFact = useAddFact(campaignId)
  const toast = useToast()
  const kept = () => {
    onSettled()
    toast('Also true in this world now')
  }
  const keep = () =>
    addFact.mutate({ text: answer.trim(), origin: answer === gap.suggestion ? 'INVENTED' : 'WRITTEN' }, { onSuccess: kept })
  return (
    <article className="grid gap-3 rounded-panel bg-panel p-4.5">
      <h3 className="font-display text-heading"><StoryText>{gap.question}</StoryText></h3>
      <p className="text-mute"><StoryText>{gap.why}</StoryText></p>
      <TextArea label="A possible answer" value={answer} onChange={setAnswer} rows={2} />
      <div className="flex flex-wrap gap-2.5">
        <Button look="go" onClick={keep} disabled={!answer.trim() || addFact.isPending}>
          Make it true
        </Button>
        <Button onClick={onSettled}>Leave it open</Button>
      </div>
      {addFact.isError && <ErrorNote error={addFact.error} className="p-0!" />}
    </article>
  )
}
