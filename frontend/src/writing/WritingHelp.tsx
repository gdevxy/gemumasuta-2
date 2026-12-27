import { type FormEvent, type ReactNode, useState } from 'react'
import { type Drafting, useAssistant } from '@/api/assistant'
import { explain } from '@/api/client'
import { SourcesLink } from '@/app/SourcesLink'
import { Busy, Button, ErrorNote, TextArea } from '@/ui'

export const KeyNeeded = () => <><SourcesLink>Add a key in your profile</SourcesLink> to have things written for you. Everything can be written by hand.</>

/** Whether anything can be written for the GM right now, and if not, why. */
export function useWritingHelp(): { available: boolean; reason: ReactNode } {
  const { data, error, isPending } = useAssistant()
  if (isPending) return { available: false, reason: null }
  if (!data) return { available: false, reason: explain(error) }
  if (!data.available) return { available: false, reason: <KeyNeeded /> }
  if (data.leftToday <= 0) return { available: false, reason: "You've used up today's writing help. It starts fresh tomorrow." }
  return { available: true, reason: null }
}

/** Asks for one thing in a sentence and shows what came back, which nobody but the GM can keep. */
export function WriteForMe<Draft>({
  label,
  placeholder,
  action,
  working,
  drafting,
  children,
}: {
  label: string
  placeholder: string
  action: string
  working: string
  drafting: Pick<Drafting<string, Draft>, 'draft' | 'error' | 'startedAt' | 'ask' | 'stop'>
  children: (draft: Draft) => ReactNode
}) {
  const { available, reason } = useWritingHelp()
  const [brief, setBrief] = useState('')
  const { draft, error, startedAt, ask, stop } = drafting

  if (!available && !startedAt && !draft) return reason && <p className="text-pretty text-mute">{reason}</p>

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (brief.trim()) void ask(brief.trim())
  }

  return (
    <div className="grid gap-5">
      <form onSubmit={submit} className="grid gap-3">
        <TextArea label={label} placeholder={placeholder} value={brief} onChange={setBrief} rows={2} disabled={startedAt !== null} />
        {startedAt === null && (
          <Button type="submit" look={draft ? 'plain' : 'go'} disabled={!brief.trim()} className="justify-self-start">
            {draft ? 'Write another one' : action}
          </Button>
        )}
      </form>
      {startedAt !== null && <Busy what={working} startedAt={startedAt} onStop={stop} hint="Stopping loses nothing." />}
      {error !== null && startedAt === null && <ErrorNote error={error} onRetry={() => submit()} />}
      {draft && startedAt === null && children(draft)}
    </div>
  )
}
