import type { CampaignCard, Id } from '@/api/contract'
import { useEvening } from '@/api/play'
import { useSession } from '@/api/script'
import { LanguageFlag } from '@/language'
import { ButtonLink, GameFace, GameRibbon, Icon, PictureCard, StoryLanguage, StoryText } from '@/ui'
import { ActionsOf, CoverOf, playedOn, type StoryActions } from './StoryCard'

/** The story that was played last, and the way straight back into it. */
export function GoOn({ story, sessionId, at, ...actions }: { story: CampaignCard; sessionId: Id; at: string } & StoryActions) {
  return (
    <section aria-labelledby="go-on">
      <h2 id="go-on" className="sr-only">Where you stopped</h2>
      <GameFace game={story.game} className="grid">
        <StoryLanguage language={story.language}>
          <PictureCard
            to={`/campaigns/${story.id}`}
            art={<CoverOf story={story} large />}
            ribbon={<GameRibbon game={story.game} />}
            title={<StoryText or="Untitled story">{story.title}</StoryText>}
            titleClass="text-[clamp(40px,5.4vw,84px)] max-w-[1100px]"
            className="min-h-[clamp(420px,58vh,560px)]"
            actions={<ActionsOf story={story} {...actions} />}
          >
            <Whereabouts sessionId={sessionId} />
            <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 max-sm:w-full">
                <ButtonLink to={`/sessions/${sessionId}/play`} look="go" icon="play" className="relative z-2 min-h-14 px-8! text-xl max-sm:w-full">Go on</ButtonLink>
                <p className="inline-flex items-center gap-2 text-mute"><Icon name="clock" size={19} />{playedOn(at)}</p>
              </div>
              <LanguageFlag language={story.language} className="max-sm:absolute! max-sm:right-5 max-sm:bottom-5" />
            </div>
          </PictureCard>
        </StoryLanguage>
      </GameFace>
    </section>
  )
}

/** Its line is there before the words, so that nothing moves when they arrive. */
function Whereabouts({ sessionId }: { sessionId: Id }) {
  const session = useSession(sessionId).data
  const evening = useEvening(sessionId).data
  const scene = session?.scenes.find(({ id }) => id === evening?.currentSceneId)
  return (
    <p className="mt-2 min-h-[1.375em] text-[clamp(19px,1.7vw,24px)] leading-snug">
      {session && evening !== undefined && (
        <span className="animate-[fade_.3s]">
          Session {session.number}: <StoryText or="Untitled">{session.title}</StoryText>
          {scene && <>, at <StoryText or="an unnamed place">{scene.name}</StoryText></>}
        </span>
      )}
    </p>
  )
}
