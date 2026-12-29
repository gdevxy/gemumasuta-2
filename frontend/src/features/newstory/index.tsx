import { type ReactNode, useEffect, useState } from 'react'
import { ToStories } from '@/app/PageBar'
import { ProfileMenu } from '@/app/ProfileMenu'
import { useOutline, useQuestions } from '@/api/assistant'
import type { GameKey, Language } from '@/api/contract'
import { LanguagePicker, useUsualLanguage } from '@/language'
import { isOffered, useGames } from '@/api/ruleset'
import { Loading, Trouble } from '@/app/states'
import { faceOf, frontOf } from '@/faces'
import { Backdrop, Button, GamePage, StoryLanguage, useToast } from '@/ui'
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
  const usual = useUsualLanguage()
  const [plan, setPlan] = useState(loadPlan)
  const language = plan.language ?? usual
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

  const offered = games.data.filter(isOffered)
  /** The plan may be from a day when there were still new stories in its game. */
  const goesOn = plan.campaignId !== null || offered.some(({ key }) => key === plan.game)
  const game = goesOn ? plan.game : null
  const known = games.data.find(({ key }) => key === plan.game)
  if (!game) {
    const choose = (chosen: GameKey) => {
      setPlan({ ...EMPTY_PLAN, game: chosen, idea: plan.idea, language: plan.language })
      if (plan.outline === null && plan.questions.length === 0) return
      questions.clear()
      outline.clear()
      toast(`${known?.name ?? 'The game you had chosen'} takes no new stories any more, so only your idea was kept.`, { undo: () => setPlan(plan) })
    }
    return (
      <Frame>
        <ChooseGame games={offered} onChoose={choose} />
      </Frame>
    )
  }

  const askQuestions = async (idea: string) => {
    update({ idea })
    const draft = await questions.ask({ game, idea, language })
    if (!draft) return
    update({ language, questions: draft.questions, askedIn: language, answers: [] })
    if (plan.answers.some(Boolean)) toast('New questions, without your answers', { undo: () => setPlan({ ...plan, language }) })
  }
  const writeByHand = (idea: string) => update({ idea, language, outline: outlineByHand(idea, frontOf(game, known?.battlefield.scenery.moods ?? [])) })
  const sketch = async (next: StoryPlan) => {
    const draft = await outline.ask({ game, idea: next.idea, answers: answersOf(next), language })
    if (draft) update({ outline: draft, language })
  }
  const answer = (index: number, text: string) => {
    const answers = plan.questions.map((_, at) => (at === index ? text : (plan.answers[at] ?? '')))
    update({ answers })
    if (answers.every(Boolean)) void sketch({ ...plan, answers })
  }

  const picker = (className?: string) => (
    <LanguagePicker language={language} onChange={(chosen: Language) => update({ language: chosen })} disabled={plan.campaignId !== null} className={className} />
  )

  const step = () => {
    if (plan.outline) return <Review plan={plan} language={language} picker={picker('bg-panel enabled:hover:bg-sheet')} outline={plan.outline} onChange={update} onDone={() => storePlan(EMPTY_PLAN)} />
    if (plan.questions.length > 0) {
      return (
        <Questions
          plan={plan}
          language={language}
          picker={picker()}
          sketching={outline}
          asking={questions}
          onAskAgain={() => void askQuestions(plan.idea)}
          onAnswer={answer}
          onSketch={() => void sketch(plan)}
          onByHand={() => writeByHand(plan.idea)}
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
        onByHand={writeByHand}
        picker={picker('bg-panel enabled:hover:bg-sheet')}
      />
    )
  }

  return (
    <Frame game={game} onStartOver={startOver} quiet={plan.outline !== null}>
      <StoryLanguage language={language}>{step()}</StoryLanguage>
    </Frame>
  )
}

function Frame({ game, quiet = false, onStartOver, children }: { game?: GameKey; quiet?: boolean; onStartOver?: () => void; children: ReactNode }) {
  return (
    <GamePage game={game}>
      <div className="relative isolate flex min-h-dvh flex-col">
        <header className="story-bar gutter relative z-10 flex min-h-[66px] items-center justify-between gap-4">
          <ToStories className="min-h-13" />
          <div className="flex items-center gap-5">
            {onStartOver && (
              <Button look="quiet" icon="again" className="px-0!" onClick={onStartOver}>
                Start over
              </Button>
            )}
            <ProfileMenu />
          </div>
        </header>
        <div className="relative isolate flex flex-1 flex-col md:[--billboard:300px] lg:[--billboard:min(62vh,560px)]">
          <Backdrop mood={faceOf(game).work} tone={quiet ? 'quiet' : 'scene'} />
          {children}
        </div>
      </div>
    </GamePage>
  )
}
