import { useMatch } from 'react-router'
import type { SuggestionCard } from '@/api/contract'
import { useSuggestions } from '@/api/suggestion'
import { useStory } from '@/app/story'
import { LanguageMark } from '@/language'
import { useRemoval } from '@/editing'
import { ButtonLink, ErrorNote, GameRibbon } from '@/ui'
import { dayOf } from '@/ui/days'
import { bringsOf } from './model'

const HEADING = 'Waiting for you'

const useWaiting = () => {
  const { isRemoved } = useRemoval()
  const suggestions = useSuggestions()
  return { ...suggestions, waiting: suggestions.data?.filter(({ id }) => !isRemoved(id)) ?? [] }
}

const titleOf = ({ kind, title }: SuggestionCard) => {
  if (kind === 'STORY') return `A story: ${title}`
  if (kind === 'SESSION') return `A session: ${title}`
  if (kind === 'SCENE') return `A scene: ${title}`
  return title
}

/** Everything that assistants suggested and the GM has not decided about. */
export function WaitingForYou() {
  const { waiting, isError, error, refetch } = useWaiting()
  if (isError && waiting.length === 0) return <ErrorNote error={error} title="What waits for you didn't load" onRetry={() => void refetch()} className="mb-8" />
  if (waiting.length === 0) return null
  return (
    <section aria-label={HEADING} className="mb-12">
      <h2 className="mb-3 font-display text-title">{HEADING}</h2>
      <ul className="rounded-panel bg-panel wrap-anywhere">
        {waiting.map((card) => (
          <li key={card.id} className="grid gap-x-8 gap-y-1 border-b border-line px-5 py-4 last:border-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-center">
            <div>
              <p className="text-mute">From {card.from}, {dayOf(card.at)}</p>
              <h3 className="text-xl leading-snug font-bold">{titleOf(card)}</h3>
              <p className="text-mute empty:hidden">{bringsOf(card)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 max-md:mt-1"><GameRibbon game={card.game} /><p className="flex flex-wrap items-center gap-x-4 gap-y-1">{card.story ?? 'new story'}<LanguageMark language={card.language} /></p></div>
            <ReadIt card={card} className="justify-self-start max-md:mt-2" />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Leads from inside a story to what waits for it, except while the GM is telling it. */
export function WaitingForStory() {
  const { campaign } = useStory().world
  const { waiting } = useWaiting()
  const playing = useMatch('/sessions/:sessionId/play')
  const fighting = useMatch('/sessions/:sessionId/fight/:battleId')
  const here = waiting.filter(({ campaignId }) => campaignId === campaign.id)
  const [first] = here
  if (!first || playing || fighting) return null
  return (
    <section aria-label={HEADING} className="gutter relative z-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line bg-sheet py-2.5">
      <p className="min-w-0 flex-1 basis-40 wrap-anywhere sm:flex-initial">
        {here.length === 1
          ? <>{first.from} suggests <strong>{first.title}</strong> {first.kind === 'CHANGES' ? 'to' : 'for'} this story.</>
          : <><strong>{here.length} suggestions</strong> are waiting for this story.</>}
      </p>
      {here.length === 1 ? <ReadIt card={first} /> : <ButtonLink to="/">See them</ButtonLink>}
    </section>
  )
}

const ReadIt = ({ card, className }: { card: SuggestionCard; className?: string }) => (
  <ButtonLink to={`/suggestions/${card.id}`} look="go" className={className}>
    <span>Read it<span className="sr-only">: {card.title}</span></span>
  </ButtonLink>
)
