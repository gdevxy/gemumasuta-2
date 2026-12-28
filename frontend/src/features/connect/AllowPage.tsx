import { type ReactNode, type SubmitEvent, useEffect, useRef, useState } from 'react'
import { hasStatus } from '@/api/client'
import { useConnectionQuestion } from '@/api/connection'
import type { ConnectionQuestion } from '@/api/contract'
import { useMe } from '@/api/identity'
import { Loading, Trouble } from '@/app/states'
import { Backdrop, brandOfHost, BrandMark, Button, ButtonLink, classes, EmptyState, Icon, type IconName, Mark, Switch } from '@/ui'

const RECEIVERS: Partial<Record<string, string>> = { 'claude.ai': 'Anthropic', 'chatgpt.com': 'OpenAI' }
const receiverOf = (host: string) => RECEIVERS[host] ?? 'whoever runs its AI'

export function AllowPage({ clientId, state }: { clientId: string; state: string }) {
  const question = useConnectionQuestion(state)
  const onSubmit = useOneAnswer()
  const [books, setBooks] = useState(false)

  if (hasStatus(question.error, 404)) return <Answered />
  if (question.isError) return <Trouble error={question.error} onRetry={() => void question.refetch()} />
  if (!question.data) return <Loading />
  return (
    <main className="gutter relative isolate grid min-h-dvh content-center py-10">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <div className="max-w-[720px] min-w-0 wrap-anywhere">
        <Question question={question.data} />
        <form method="post" action="/oauth2/authorize" onSubmit={onSubmit} className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
          {question.data.hasBooks && (
            <Switch name="books" label="It may also read my books" checked={books} onChange={setBooks} className="mb-4 basis-full rounded-panel bg-panel p-5 text-lg sm:px-7">
              It can then look things up in every book you brought. What it finds there is sent to {receiverOf(question.data.host)} as well.
            </Switch>
          )}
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
      <Meeting host={host} />
      <h1 className="mt-6 font-display text-question">Allow {assistant} into your stories?</h1>
      <p className="mt-3 text-mute">Signed in as {me?.name}</p>
      <dl className="mt-6 grid gap-x-7 gap-y-5 rounded-panel bg-panel p-5 text-lg sm:grid-cols-[fit-content(35%)_minmax(0,1fr)] sm:p-7">
        <Abilities icon="check" title={`${assistant} can`} abilities={['read all your stories, with their secrets and what happened in play', 'suggest new stories, sessions, scenes and people, and changes to those you have']} />
        <Abilities icon="close" title={`${assistant} can't`} abilities={['add or change anything until you keep it here', 'remove anything']} />
      </dl>
      <p className="mt-5 text-pretty">
        What {assistant} reads is sent to {receiverOf(host)}, under your own agreement with them.
      </p>
      <p className="mt-2 text-mute">
        Access goes to <strong className="text-ink">{host}</strong>
      </p>
      {onThisComputer && (
        <p className="mt-4 flex gap-3 rounded-panel bg-panel p-4.5 font-bold text-pretty text-warn">
          <Icon name="screen" />
          This goes to a program on your own computer. Only allow it if you started this yourself just now.
        </p>
      )}
    </>
  )
}

/** Its mark is shown for an address that belongs to its owner, and not for a name that anybody can give themselves. */
function Meeting({ host }: { host: string }) {
  const brand = brandOfHost(host)
  const tile = 'grid size-16 place-items-center rounded-[min(var(--round-panel),18px)] bg-panel inset-ring inset-ring-line'
  return (
    <div aria-hidden="true" className="flex items-center gap-3">
      <span className={tile}>{brand ? <BrandMark of={brand} className="size-8" /> : <Icon name="plug" size={32} />}</span>
      <span className="flex gap-1.5 text-mute">{[0, 1, 2].map((dot) => <span key={dot} className="size-1.5 rounded-full bg-current" />)}</span>
      <span data-wakes-mark className={tile}><Mark className="size-11" /></span>
    </div>
  )
}

function Abilities({ icon, title, abilities }: { icon: IconName; title: string; abilities: string[] }) {
  return (
    <div className="col-span-full grid grid-cols-subgrid gap-y-1">
      <dt className="font-bold">{title}</dt>
      <dd>
        <ul className="grid gap-1.5">
          {abilities.map((ability) => (
            <li key={ability} className="flex gap-2.5">
              <span className={classes('mt-1', icon === 'check' ? 'text-known' : 'text-warn')}><Icon name={icon} size={20} /></span>
              <span>{ability}</span>
            </li>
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
