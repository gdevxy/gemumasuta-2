import { type ReactNode, type SubmitEvent, useEffect, useRef } from 'react'
import { hasStatus } from '@/api/client'
import { useConnectionQuestion } from '@/api/connection'
import type { ConnectionQuestion } from '@/api/contract'
import { useMe } from '@/api/identity'
import { Loading, Trouble } from '@/app/states'
import { Backdrop, Button, ButtonLink, EmptyState } from '@/ui'

const RECEIVERS: Partial<Record<string, string>> = { 'claude.ai': 'Anthropic', 'chatgpt.com': 'OpenAI' }

export function AllowPage({ clientId, state }: { clientId: string; state: string }) {
  const question = useConnectionQuestion(state)
  const onSubmit = useOneAnswer()

  if (hasStatus(question.error, 404)) return <Answered />
  if (question.isError) return <Trouble error={question.error} onRetry={() => void question.refetch()} />
  if (!question.data) return <Loading />
  return (
    <main className="gutter relative isolate grid min-h-dvh content-center py-10">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <div className="max-w-[720px] min-w-0 wrap-anywhere">
        <Question question={question.data} />
        <form method="post" action="/oauth2/authorize" onSubmit={onSubmit} className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
          <input type="hidden" name="client_id" value={clientId} />
          <input type="hidden" name="state" value={state} />
          <Button type="submit" name="scope" value="stories" look="go" className="min-h-14 min-w-40 px-7 text-lg">
            Allow
          </Button>
          <Button type="submit" look="quiet" className="min-h-14 px-0! text-lg">
            Not now
          </Button>
        </form>
      </div>
    </main>
  )
}

/** A disabled button would drop out of the form, and the answer with it. The page can return from the browser's memory, and then answers again. */
function useOneAnswer() {
  const answered = useRef(false)
  useEffect(() => {
    const ask = () => {
      answered.current = false
    }
    window.addEventListener('pageshow', ask)
    return () => window.removeEventListener('pageshow', ask)
  }, [])
  return (event: SubmitEvent) => {
    if (answered.current) event.preventDefault()
    answered.current = true
  }
}

function Question({ question: { assistant, host, onThisComputer } }: { question: ConnectionQuestion }) {
  const { data: me } = useMe()
  return (
    <>
      <h1 className="font-display text-question">Allow {assistant} into your stories?</h1>
      <p className="mt-3 text-mute">Signed in as {me?.name}</p>
      <dl className="mt-6 grid gap-x-7 gap-y-5 rounded-panel bg-panel p-5 text-lg sm:grid-cols-[fit-content(35%)_minmax(0,1fr)] sm:p-7">
        <Abilities title={`${assistant} can`} abilities={['read all your stories, with their secrets and what happened in play', 'suggest new stories, sessions, scenes and people']} />
        <Abilities title={`${assistant} can't`} abilities={['change or remove anything', 'add anything until you keep it here']} />
      </dl>
      <p className="mt-5 text-pretty">
        What {assistant} reads is sent to {RECEIVERS[host] ?? 'whoever runs its AI'}, under your own agreement with them.
      </p>
      <p className="mt-2 text-mute">
        Access goes to <strong className="text-ink">{host}</strong>
      </p>
      {onThisComputer && (
        <p className="mt-4 rounded-panel bg-panel p-4.5 font-bold text-pretty text-warn">
          This goes to a program on your own computer. Only allow it if you started this yourself just now.
        </p>
      )}
    </>
  )
}

function Abilities({ title, abilities }: { title: string; abilities: string[] }) {
  return (
    <div className="col-span-full grid grid-cols-subgrid gap-y-1">
      <dt className="font-bold">{title}</dt>
      <dd>
        <ul className="grid gap-1.5">
          {abilities.map((ability) => (
            <li key={ability}>{ability}</li>
          ))}
        </ul>
      </dd>
    </div>
  )
}

function Answered() {
  return (
    <DeadEnd title="Nothing to answer here">
      This question was already answered, or it was asked of another account. To connect, start again in your assistant.
    </DeadEnd>
  )
}

export function Failed() {
  return <DeadEnd title="This connection couldn't start">Remove Gemumasuta from your assistant, add it again, and try once more.</DeadEnd>
}

function DeadEnd({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="gutter relative isolate grid min-h-dvh content-center">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <EmptyState title={title} action={<ButtonLink to="/">To your stories</ButtonLink>}>
        {children}
      </EmptyState>
    </main>
  )
}
