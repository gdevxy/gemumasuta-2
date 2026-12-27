import { useId, useState, type FormEvent } from 'react'
import { useAssistant } from '@/api/assistant'
import { Busy, Button, ErrorNote, TextField } from '@/ui'

interface Props {
  typed: string
  onType: (text: string) => void
  startedAt: number | null
  error: unknown
  onAsk: (prompt: string) => void
  onStop: () => void
  /** Writes it into the evening without asking for words. */
  onNote: (text: string) => Promise<unknown>
  /** What they will most likely ask next. */
  likely?: string
}

export const Surprise = ({ typed, onType, startedAt, error, onAsk, onStop, onNote, likely }: Props) => {
  const assistant = useAssistant()
  const title = useId()
  const [noting, setNoting] = useState(false)
  const helpless = assistant.data?.available === false
  const text = typed.trim()

  const note = async () => {
    setNoting(true)
    if (await onNote(text)) onType('')
    setNoting(false)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text) return
    if (helpless) void note()
    else onAsk(text)
  }

  return (
    <section aria-labelledby={title} className="grid gap-2">
      <form onSubmit={submit} className="flex flex-wrap items-start gap-2 rounded-panel bg-panel p-4">
        <div className="mb-1.5 grid basis-full gap-1">
          <h2 id={title} className="font-display text-heading">{helpless ? 'Something to remember' : 'Assistant, help me with that'}</h2>
          {!helpless && <p className="text-mute">Tell the AI what just happened, or ask it a question. It knows your story and answers with words you can read aloud.</p>}
        </div>
        <TextField label={helpless ? 'What happened' : 'What happened, or your question'} hideLabel className="flex-1 basis-72" autoComplete="off" value={typed} onChange={onType}
          placeholder={helpless ? 'What happened?' : 'They call the police. Or: what is behind the bar?'} />
        {!helpless && <Button type="submit" look="go" icon="companion">Help me</Button>}
        {(helpless || text) && <Button type={helpless ? 'submit' : 'button'} disabled={!text || noting} onClick={helpless ? undefined : () => void note()}>Just note it</Button>}
        {!helpless && likely && startedAt === null && (
          <div className="flex basis-full"><Button icon="look" className="text-left!" onClick={() => onAsk(likely)}>{likely}</Button></div>
        )}
      </form>
      {startedAt !== null && <Busy what="The assistant is writing" hint="Go on reading, it will appear right here." startedAt={startedAt} onStop={onStop} />}
      {startedAt === null && error !== null && (
        <ErrorNote error={error} title="The assistant has no answer this time" onRetry={text ? () => onAsk(text) : undefined} />
      )}
    </section>
  )
}
