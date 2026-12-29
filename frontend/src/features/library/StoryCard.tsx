import type { CampaignCard } from '@/api/contract'
import { LanguageFlag } from '@/language'
import { faceOf } from '@/faces'
import { classes, GameFace, GameRibbon, Icon, IconButton, PictureCard, pick, SceneArt, StoryLanguage, StoryText } from '@/ui'
import { dayOf } from '@/ui/days'

export interface StoryActions {
  onPin: (story: CampaignCard) => void
  onRemove: (story: CampaignCard) => void
}

export const playedOn = (at: string) => {
  const day = dayOf(at)
  return /^\d/.test(day) ? `Played on ${day}` : `Played ${day}`
}

export const CoverOf = ({ story, large = false }: { story: CampaignCard; large?: boolean }) =>
  <SceneArt size={large ? 'full' : 'medium'} lazy={!large} mood={pick(faceOf(story.game).covers, story.title)} seed={story.id} />

const nameOf = ({ title }: CampaignCard) => title || 'the untitled story'

/** Without a pin from a backend that cannot keep it. */
export const ActionsOf = ({ story, onPin, onRemove }: { story: CampaignCard } & StoryActions) => (
  <>
    {story.pinned !== undefined && (
      <IconButton icon="pin" label={`Pin ${nameOf(story)}`} aria-pressed={story.pinned} data-pin={story.id}
        className={story.pinned ? 'bg-accent! text-on-accent!' : 'bg-sheet! text-ink!'} onClick={() => onPin(story)} />
    )}
    <IconButton icon="remove" label={`Remove ${nameOf(story)}`} className="bg-sheet! text-ink!" onClick={() => onRemove(story)} />
  </>
)

/** `large` is for a few of them on their own, `medium` stands below the one to go on with, `compact` is for many. */
export type StorySize = 'large' | 'medium' | 'compact'

const HEIGHTS: Record<StorySize, string> = { large: 'min-h-[clamp(380px,56vh,520px)]', medium: 'min-h-[clamp(320px,42vh,400px)]', compact: 'min-h-[272px]' }

interface Props extends StoryActions {
  story: CampaignCard
  playedAt: string | null
  size: StorySize
  wide: boolean
}

export function StoryCard({ story, playedAt, size, wide, ...actions }: Props) {
  const compact = size === 'compact'
  return (
    <GameFace game={story.game} className={classes('grid', wide && 'md:col-span-2')}>
      <StoryLanguage language={story.language}>
        <PictureCard
          to={`/campaigns/${story.id}`}
          art={<CoverOf story={story} />}
          ribbon={<GameRibbon game={story.game} />}
          title={<StoryText or="Untitled story">{story.title}</StoryText>}
          titleClass={compact ? 'text-[clamp(26px,2.2vw,32px)] line-clamp-3 leading-[1.08]!' : 'text-[clamp(34px,3.6vw,56px)]'}
          className={HEIGHTS[size]}
          actions={<ActionsOf story={story} {...actions} />}
        >
          <p className={classes('leading-snug', compact ? 'mt-1 line-clamp-2' : 'mt-2 line-clamp-3 text-[19px]', wide ? 'max-w-[860px]' : 'max-w-[600px]')}>
            <StoryText>{story.premise}</StoryText>
          </p>
          <div className="mt-2 flex min-h-6 items-end justify-between gap-4 text-mute">
            <p className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-2">
                <Icon name="people" size={19} />
                <span>{story.people}<span className="@max-[21rem]/card:sr-only"> {story.people === 1 ? 'person' : 'people'}</span></span>
              </span>
              {playedAt && <span className="inline-flex items-center gap-2"><Icon name="clock" size={19} />{playedOn(playedAt)}</span>}
            </p>
            <LanguageFlag language={story.language} />
          </div>
        </PictureCard>
      </StoryLanguage>
    </GameFace>
  )
}
