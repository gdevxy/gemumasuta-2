import { type ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ProfileMenu } from '@/app/ProfileMenu'
import { useOutline, useQuestions } from '@/api/assistant'
import type { GameKey } from '@/api/contract'
import { useGames } from '@/api/ruleset'
import { Loading, Trouble } from '@/app/states'
import { Backdrop, Button, GamePage, useToast, worldOf } from '@/ui'
import { ChooseGame } from './ChooseGame'
import { Idea } from './Idea'
import { answersOf, EMPTY_PLAN, loadPlan, outlineByHand, storePlan, type StoryPlan } from './model'
import { Questions } from './Questions'
import { Review } from './Review'

export function NewStoryPage() {
  const games = useGames()
  const toast = useToast()
  const questions = useQuestions()
  const outline = useOutline()
  const [plan, setPlan] = useState(loadPlan)
  const update = (patch: Partial<StoryPlan>) => setPlan((current) => ({ ...current, ...patch }))

  useEffect(() => storePlan(plan), [plan])

  if (games.isError) return <Trouble error={games.error} onRetry={() => void games.refetch()} />
  if (!games.data) return <Loading />

  const startOver = () => {
    questions.clear()
    outline.clear()
    setPlan(EMPTY_PLAN)
    toast('Started over', { undo: () => setPlan(plan) })
  }

  const { game } = plan
  if (!game) {
    return (
      <Frame>
        <ChooseGame games={games.data} onChoose={(key) => update({ game: key })} />
      </Frame>
    )
  }

  const askQuestions = async (idea: string) => {
    update({ idea })
    const draft = await questions.ask({ game, idea })
    if (draft) update({ questions: draft.questions, answers: [] })
  }
  const sketch = async (next: StoryPlan) => {
    const draft = await outline.ask({ game, idea: next.idea, answers: answersOf(next) })
    if (draft) update({ outline: draft })
  }
  const answer = (index: number, text: string) => {
    const answers = plan.questions.map((_, at) => (at === index ? text : (plan.answers[at] ?? '')))
    update({ answers })
    if (answers.every(Boolean)) void sketch({ ...plan, answers })
  }

  const step = () => {
    if (plan.outline) return <Review plan={plan} outline={plan.outline} onChange={update} onDone={() => storePlan(EMPTY_PLAN)} />
    if (plan.questions.length > 0) {
      return (
        <Questions
          plan={plan}
          sketching={outline}
          onAnswer={answer}
          onSketch={() => void sketch(plan)}
          onByHand={() => update({ outline: outlineByHand(plan.idea, worldOf(game).front) })}
        />
      )
    }
    return (
      <Idea
        game={game}
        idea={plan.idea}
        asking={questions}
        onType={(idea) => update({ idea })}
        onAsk={(idea) => void askQuestions(idea)}
        onByHand={(idea) => update({ idea, outline: outlineByHand(idea, worldOf(game).front) })}
      />
    )
  }

  return (
    <Frame game={game} onStartOver={startOver} quiet={plan.outline !== null}>
      {step()}
    </Frame>
  )
}

function Frame({ game = 'shadowrun-6e', quiet = false, onStartOver, children }: { game?: GameKey; quiet?: boolean; onStartOver?: () => void; children: ReactNode }) {
  return (
    <GamePage game={game}>
      <div className="relative isolate flex min-h-dvh flex-col">
        <header className="story-bar gutter relative z-10 flex min-h-[66px] items-center justify-between gap-4">
          <Link to="/" className="flex min-h-11 items-center font-display text-[25px] text-mute hover:text-ink">
            Stories
          </Link>
          <div className="flex items-center gap-5">
            {onStartOver && (
              <Button look="quiet" className="px-0!" onClick={onStartOver}>
                Start over
              </Button>
            )}
            <ProfileMenu />
          </div>
        </header>
        <div className="relative isolate flex flex-1 flex-col md:[--billboard:300px] lg:[--billboard:min(62vh,560px)]">
          <Backdrop mood={worldOf(game).work} tone={quiet ? 'quiet' : 'scene'} />
          {children}
        </div>
      </div>
    </GamePage>
  )
}
