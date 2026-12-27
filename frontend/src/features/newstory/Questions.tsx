import { type FormEvent, type ReactNode, useState } from 'react'
import type { Drafting } from '@/api/assistant'
import type { Language } from '@/api/contract'
import { nameOf } from '@/language'
import { Busy, Button, classes, ErrorNote, TextField } from '@/ui'
import { firstOpenQuestion, type StoryPlan } from './model'

type Running = Pick<Drafting<never, unknown>, 'startedAt' | 'error' | 'stop'>

export function Questions({
  plan,
  language,
  picker,
  sketching,
  asking,
  onAnswer,
  onSketch,
  onAskAgain,
  onByHand,
}: {
  plan: StoryPlan
  language: Language
  picker: ReactNode
  sketching: Running
  asking: Running
  onAnswer: (index: number, answer: string) => void
  onSketch: () => void
  onAskAgain: () => void
  onByHand: () => void
}) {
  const [chosen, setChosen] = useState<number | null>(null)
  const current = chosen ?? firstOpenQuestion(plan)
  const question = plan.questions[current]
  const { startedAt, error, stop } = sketching
  const running = startedAt !== null || asking.startedAt !== null

  const answer = (text: string) => {
    setChosen(null)
    onAnswer(current, text)
  }

  return (
    <main className="below-art gutter grid flex-1 content-start items-center gap-x-[5vw] gap-y-9 pb-10 lg:content-center lg:grid-cols-[minmax(0,1.25fr)_minmax(0,.9fr)]">
      {asking.startedAt !== null ? (
        <section>
          <h1 className="mb-7 font-display text-question">Your questions are coming</h1>
          <Busy what="Thinking of five questions" hint="You can stop, and keep the ones you have." startedAt={asking.startedAt} onStop={asking.stop} />
        </section>
      ) : startedAt !== null ? (
        <section>
          <h1 className="mb-7 font-display text-question">Your story is being written</h1>
          <Busy
            what="Sketching people, secrets and scenes"
            hint="It's a whole evening of text, so give it a minute or two."
            startedAt={startedAt}
            onStop={stop}
          />
        </section>
      ) : question ? (
        <section key={current} className="animate-[rise_.35s]">
          <Steps plan={plan} current={current} onOpen={setChosen} />
          <h1 className="mb-7 font-display text-question" lang={plan.askedIn ?? undefined}>{question.question}</h1>
          <Suggestions suggestions={question.suggestions} language={plan.askedIn ?? undefined} given={plan.answers[current] ?? ''} onAnswer={answer} />
        </section>
      ) : (
        <section>
          <Steps plan={plan} current={current} onOpen={setChosen} />
          <h1 className="mb-7 font-display text-question">Ready to sketch it</h1>
          {error !== null && <ErrorNote error={error} title="The story isn't written yet" className="mb-4" />}
          <div className="flex flex-wrap gap-2.5">
            <Button look="go" className="min-h-14 px-7 text-lg" onClick={onSketch}>
              Sketch my story
            </Button>
            <Button className="min-h-14 bg-panel! px-7 text-lg hover:bg-sheet!" onClick={onByHand}>
              Write it by hand
            </Button>
          </div>
        </section>
      )}
      <SoFar plan={plan} current={running ? -1 : current} onOpen={running ? undefined : setChosen}>
        {!running && <WrittenIn asked={plan.askedIn} language={language} picker={picker} error={asking.error} onAskAgain={() => { setChosen(null); onAskAgain() }} />}
      </SoFar>
    </main>
  )
}

/** Another language counts for the story. What was asked already stays, unless the GM wants it asked again. */
function WrittenIn({ asked, language, picker, error, onAskAgain }: { asked: Language | null; language: Language; picker: ReactNode; error: unknown; onAskAgain: () => void }) {
  const name = <span lang={language}>{nameOf(language)}</span>
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">Written in {picker}</p>
      {asked && asked !== language && (
        <div role="status" className="mt-2.5">
          <p className="text-pretty text-mute">Your story will be in {name}. These questions and your answers stay as they are.</p>
          <Button look="quiet" className="px-0!" onClick={onAskAgain}><span>Ask me new ones in {name}</span></Button>
          {error !== null && <ErrorNote error={error} title="There are no new questions yet" className="mt-2 p-0!" />}
        </div>
      )}
    </div>
  )
}

function Steps({ plan, current, onOpen }: { plan: StoryPlan; current: number; onOpen: (index: number) => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4">
    <ol className="flex gap-1.5" aria-label="Questions">
      {plan.questions.map(({ question }, index) => {
        const answered = Boolean(plan.answers[index])
        return (
          <li key={question}>
            <button
              type="button"
              disabled={!answered && index !== current}
              aria-current={index === current ? 'step' : undefined}
              aria-label={`Question ${index + 1} of ${plan.questions.length}${answered ? ', answered' : ''}`}
              onClick={() => onOpen(index)}
              className={classes(
                'grid h-11 w-12 content-center before:h-1.5 before:rounded-control before:content-[""]',
                index === current ? 'before:bg-accent' : answered ? 'before:bg-known' : 'before:bg-ink/30',
              )}
            />
          </li>
        )
      })}
    </ol>
    {current < plan.questions.length && <p className="text-lg font-semibold tabular-nums">{current + 1} of {plan.questions.length}</p>}
    </div>
  )
}

function Suggestions({ suggestions, language, given, onAnswer }: { suggestions: string[]; language: Language | undefined; given: string; onAnswer: (answer: string) => void }) {
  const [own, setOwn] = useState(suggestions.includes(given) ? '' : given)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (own.trim()) onAnswer(own.trim())
  }
  return (
    <div className="grid max-w-[680px] gap-[7px]">
      {suggestions.map((suggestion) => (
        <button
          key={suggestion}
          lang={language}
          type="button"
          aria-pressed={given === suggestion}
          onClick={() => onAnswer(suggestion)}
          className={classes(
            'flex min-h-[66px] items-center justify-between gap-3.5 rounded-panel px-5.5 py-3 text-left font-display text-[clamp(20px,var(--size-heading),27px)] transition-[transform,background-color] hover:translate-x-2 hover:bg-accent hover:text-on-accent',
            given === suggestion ? 'bg-ink text-ground' : 'bg-panel',
          )}
        >
          {suggestion}
          <span aria-hidden="true" className="size-2.5 shrink-0 rotate-45 border-t-3 border-r-3 border-current" />
        </button>
      ))}
      <form onSubmit={submit} className="mt-1.5 flex gap-2">
        <TextField hideLabel label="Your own answer" placeholder="Or something else entirely" value={own} onChange={setOwn} className="flex-1 *:[input]:bg-panel" />
        <Button type="submit" className="bg-panel! hover:bg-sheet!" disabled={!own.trim()}>
          That
        </Button>
      </form>
    </div>
  )
}

function SoFar({ plan, current, onOpen, children }: { plan: StoryPlan; current: number; onOpen: ((index: number) => void) | undefined; children: ReactNode }) {
  return (
    <section className="self-end rounded-panel bg-panel p-5 sm:p-6">
      <h2 className="font-display text-heading">So far</h2>
      <p className="mt-1.5 text-lg">{plan.idea}</p>
      <dl className="mt-3">
        {plan.questions.map(({ question }, index) => {
          const answer = plan.answers[index]
          if (!answer || index === current) return null
          return (
            <div key={question} className="border-t border-line py-2.5">
              <dt lang={plan.askedIn ?? undefined} className="text-[15px] text-mute">{question}</dt>
              <dd className="flex items-baseline justify-between gap-4">
                <span className="font-bold">{answer}</span>
                {onOpen && (
                  <button type="button" onClick={() => onOpen(index)} className="-my-2 min-h-11 shrink-0 text-mute underline underline-offset-4 hover:text-ink">
                    Change<span className="sr-only"> the answer to: {question}</span>
                  </button>
                )}
              </dd>
            </div>
          )
        })}
      </dl>
      {children}
    </section>
  )
}
