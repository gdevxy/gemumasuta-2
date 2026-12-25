import { type FormEvent, useState } from 'react'
import type { Drafting } from '@/api/assistant'
import type { GameKey } from '@/api/contract'
import { Busy, Button, ErrorNote, TextArea } from '@/ui'
import { useWritingHelp } from '@/writing/WritingHelp'

const EXAMPLES: Record<GameKey, string[]> = {
  'shadowrun-6e': ['A truck of tuna leaves the docks at four, and there is no tuna', 'A wedding both families want stopped', 'Somebody is stealing one minute from every clock in Tacoma'],
  'paranoia-perfect': ['A sector has been perfectly happy for 211 days', 'The team must return a balloon', 'Everyone has been promoted, including the furniture'],
}

export function Idea({
  game,
  idea,
  asking,
  onAsk,
  onByHand,
}: {
  game: GameKey
  idea: string
  asking: Pick<Drafting<never, unknown>, 'startedAt' | 'error' | 'stop'>
  onAsk: (idea: string) => void
  onByHand: (idea: string) => void
}) {
  const { available, reason } = useWritingHelp()
  const [text, setText] = useState(idea)
  const { startedAt, error, stop } = asking
  const running = startedAt !== null

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (available && text.trim()) onAsk(text.trim())
  }

  return (
    <main className="below-art gutter grid flex-1 content-start lg:content-center pb-10">
      <form onSubmit={submit} className="max-w-[760px]">
        <h1 className="font-display text-hero">One idea is enough</h1>
        <TextArea
          label="What is it about?"
          placeholder="A sentence, a picture in your head, something you overheard"
          value={text}
          onChange={setText}
          disabled={running}
          rows={3}
          className="mt-7 text-read [&_label]:text-lg"
        />
        {!text && (
          <ul className="mt-3 grid gap-1.5" aria-label="Examples">
            {EXAMPLES[game].map((example) => (
              <li key={example}>
                <button type="button" onClick={() => setText(example)} className="min-h-11 rounded-panel bg-panel px-4 py-2 text-left hover:bg-sheet">
                  {example}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 grid gap-4">
          {running && <Busy what="Thinking of five questions" hint="You can stop, your idea stays here." startedAt={startedAt} onStop={stop} />}
          {error !== null && !running && <ErrorNote error={error} onRetry={() => submit()} />}
          {!running && (
            <div className="flex flex-wrap gap-2.5">
              {available && (
                <Button type="submit" look="go" className="min-h-14 px-7 text-lg" disabled={!text.trim()}>
                  Ask me five questions
                </Button>
              )}
              <Button className="min-h-14 bg-panel! px-7 text-lg hover:bg-sheet!" look={available ? 'plain' : 'go'} onClick={() => onByHand(text.trim())}>
                Write it by hand
              </Button>
            </div>
          )}
          {reason && <p className="max-w-[560px] rounded-panel bg-panel p-4">{reason}</p>}
        </div>
      </form>
    </main>
  )
}
