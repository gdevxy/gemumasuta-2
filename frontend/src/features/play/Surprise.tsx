import { useState, type FormEvent } from 'react'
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
}

export const Surprise = ({ typed, onType, startedAt, error, onAsk, onStop, onNote }: Props) => {
  const assistant = useAssistant()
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
    <section aria-label="Something you didn't prepare" className="grid gap-2">
      <form onSubmit={submit} className="flex flex-wrap items-start gap-2 rounded-panel bg-panel p-3">
        <TextField label="Something you didn't prepare" hideLabel className="flex-1 basis-72" autoComplete="off" value={typed} onChange={onType}
          placeholder={helpless ? 'Something happened you want to remember?' : "They did something you didn't prepare?"} />
        {!helpless && <Button type="submit" look="go">Give me words</Button>}
        {(helpless || text) && <Button type={helpless ? 'submit' : 'button'} disabled={!text || noting} onClick={helpless ? undefined : () => void note()}>Just note it</Button>}
      </form>
      {startedAt !== null && <Busy what="Writing what you'll say" hint="Go on reading, it will appear right here." startedAt={startedAt} onStop={onStop} />}
      {startedAt === null && error !== null && (
        <ErrorNote error={error} title="No words this time" onRetry={text ? () => onAsk(text) : undefined} />
      )}
    </section>
  )
}
