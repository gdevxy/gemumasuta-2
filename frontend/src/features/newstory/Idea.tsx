import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import type { Drafting } from '@/api/assistant'
import type { GameKey } from '@/api/contract'
import { faceOf } from '@/faces'
import { Busy, Button, classes, ErrorNote, TextArea } from '@/ui'
import { useWritingHelp } from '@/writing/WritingHelp'

/** Far from everything that can be pressed, because its colours are not ours. */
const OwnersSign = ({ game }: { game: GameKey }) => {
  const { ownersSign: sign } = faceOf(game)
  return sign && (
    <Link to="/credits" className="mt-14 justify-self-end lg:absolute lg:right-[max(3.4vw,16px)] lg:bottom-10">
      <img src={sign.picture} alt={sign.name} width={84} height={84} className="h-auto" />
    </Link>
  )
}

export function Idea({
  game,
  idea: text,
  asking,
  picker,
  onType,
  onAsk,
  onByHand,
}: {
  game: GameKey
  idea: string
  asking: Pick<Drafting<never, unknown>, 'startedAt' | 'error' | 'stop'>
  picker: ReactNode
  onType: (idea: string) => void
  onAsk: (idea: string) => void
  onByHand: (idea: string) => void
}) {
  const { available, reason } = useWritingHelp()
  const { startedAt, error, stop } = asking
  const running = startedAt !== null

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (available && text.trim()) onAsk(text.trim())
  }

  return (
    <main className="below-art gutter relative grid flex-1 content-start lg:content-center pb-10">
      <form onSubmit={submit} className="max-w-[760px]">
        <h1 className="font-display text-hero">One idea is enough</h1>
        <TextArea
          label="What is it about?"
          placeholder="A sentence, a picture in your head, something you overheard"
          value={text}
          onChange={onType}
          disabled={running}
          rows={3}
          className="mt-7 text-read [&_label]:text-lg"
        />
        {!text && (
          <ul className="mt-3 grid gap-1.5" aria-label="Examples">
            {faceOf(game).examples.map((example) => (
              <li key={example}>
                <button type="button" onClick={() => onType(example)} className="min-h-11 rounded-panel bg-panel px-4 py-2 text-left hover:bg-sheet">
                  {example}
                </button>
              </li>
            ))}
          </ul>
        )}
        {!running && <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-lg">Written in {picker}</p>}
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
              <Button className={classes('min-h-14 px-7 text-lg', available && 'bg-panel! hover:bg-sheet!')} look={available ? 'plain' : 'go'} onClick={() => onByHand(text.trim())}>
                Write it by hand
              </Button>
            </div>
          )}
          {reason && <p className="max-w-[560px] rounded-panel bg-panel p-4 text-pretty">{reason}</p>}
        </div>
      </form>
      <OwnersSign game={game} />
    </main>
  )
}
