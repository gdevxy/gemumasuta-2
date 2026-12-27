import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { hasStatus } from '@/api/client'
import type { Game, GameKey, Id, Kept, Suggestion, World } from '@/api/contract'
import { useGames } from '@/api/ruleset'
import { useDiscardSuggestion, useKeepSuggestion, useSuggestion } from '@/api/suggestion'
import { useWorld } from '@/api/world'
import { Loading, Trouble } from '@/app/states'
import { useRemoval } from '@/editing'
import { LanguageMark } from '@/language'
import { Backdrop, Button, ButtonLink, EditableText, EmptyState, ErrorNote, GamePage, KeepBar, StoryLanguage, StoryText, useToast } from '@/ui'
import { dayOf } from '@/ui/days'
import { useKeptInTab } from '@/ui/useKeptInTab'
import { PersonPreview } from '@/writing/PersonPreview'
import { caughtUp, leftOut, newsOf, opened, partsToKeep, putBack, type Reading, reworded, scenesOf } from './model'
import { type Editing, People, Scenes, Secrets, SessionWords, SubjectScene } from './Parts'

export function SuggestionPage() {
  const { suggestionId = '' } = useParams()
  const { isRemoved } = useRemoval()
  const suggestion = useSuggestion(suggestionId)
  const world = useWorld(suggestion.data?.campaignId ?? undefined)
  const games = useGames()

  if (hasStatus(suggestion.error, 404) || isRemoved(suggestionId)) return <Gone />
  const queries = [suggestion, world, games].filter((query) => query.isEnabled)
  const failed = queries.find((query) => query.isError && query.data === undefined)
  if (failed) return <Trouble error={failed.error} onRetry={() => queries.forEach((query) => query.isError && void query.refetch())} />

  const game = games.data?.find(({ key }) => key === suggestion.data?.game)
  if (!suggestion.data || !game || (suggestion.data.campaignId && !world.data)) return <Loading />
  return (
    <Frame game={game.key} world={world.data}>
      <StoryLanguage language={suggestion.data.language ?? world.data?.campaign.language}>
        <Read key={suggestionId} suggestion={suggestion.data} world={world.data} game={game} />
      </StoryLanguage>
    </Frame>
  )
}

function Frame({ game, world, children }: { game: GameKey; world?: World; children: ReactNode }) {
  return (
    <GamePage game={game}>
      <div className="relative isolate flex min-h-dvh flex-col">
        <header className="story-bar gutter relative z-10 flex min-h-[66px] items-center gap-x-5 font-display text-[25px]">
          <Link to="/" className="flex min-h-11 items-center text-mute hover:text-ink">Stories</Link>
          {world && (
            <Link to={`/campaigns/${world.campaign.id}`} className="flex min-h-11 min-w-0 items-center">
              <span className="one-line"><StoryText or="Untitled story">{world.campaign.title}</StoryText></span>
            </Link>
          )}
        </header>
        <div className="relative isolate flex flex-1 flex-col">
          <Backdrop tone="quiet" />
          {children}
        </div>
      </div>
    </GamePage>
  )
}

const Gone = () => (
  <Frame game="shadowrun-6e">
    <main className="gutter py-20">
      <EmptyState title="This is not waiting any more" action={<ButtonLink to="/">To your stories</ButtonLink>}>
        It was kept or discarded in the meantime, perhaps in another tab.
      </EmptyState>
    </main>
  </Frame>
)

const addressOf = ({ campaignId, sessionId, sceneId, personId }: Kept) => {
  if (sessionId && sceneId) return `/sessions/${sessionId}/scenes/${sceneId}`
  if (personId) return `/campaigns/${campaignId}/people/${personId}`
  return sessionId ? `/sessions/${sessionId}` : `/campaigns/${campaignId}`
}

const HEADINGS = { STORY: 'A new story', SESSION: 'A new session', SCENE: 'A new scene', PERSON: 'Somebody new' }

function Read({ suggestion, world, game }: { suggestion: Suggestion; world: World | undefined; game: Game }) {
  const { id, kind, from, at, incomplete } = suggestion
  const [stored, setStored] = useKeptInTab<Reading>(`suggestion-${id}`, opened(suggestion))
  const reading = caughtUp(stored, suggestion)
  const change = (next: (reading: Reading) => Reading) => setStored((now) => next(caughtUp(now, suggestion)))
  const edit = (patch: (parts: Reading['parts']) => Partial<Reading['parts']>) =>
    change((now) => ({ ...now, parts: { ...now.parts, ...patch(now.parts) } }))
  const keep = useKeepSuggestion(id)
  const discard = useDiscardSuggestion()
  const { remove } = useRemoval()
  const navigate = useNavigate()
  const toast = useToast()

  const kept = partsToKeep(reading)
  const { story, session } = kept
  const isDone = keep.isPending || keep.isSuccess
  const title = story?.title || session?.title || HEADINGS[kind]

  const keepIt = () =>
    keep.mutateAsync({ ...kept, version: reading.version }).then((result) => navigate(addressOf(result), { replace: true }), () => undefined)
  const discardIt = () => {
    void navigate('/')
    remove({ id, message: 'Discarded', commit: () => discard.mutateAsync(id) })
  }

  const editing: Editing = {
    game,
    people: [...(world?.people ?? []), ...kept.people],
    secrets: [...(world?.secrets ?? []), ...kept.secrets],
    added: reading.added,
    onPerson: (next) => edit(({ people }) => ({ people: people.map((person) => (person.id === next.id ? next : person)) })),
    onScene: (place, next) => edit(({ scenes }) => ({ scenes: scenes.map((scene, index) => (index === place ? reworded(scene, next) : scene)) })),
    onLeaveOut: (what, which, name) => {
      change((now) => leftOut(now, what, which))
      toast(`${name} left out`, { undo: () => change((now) => putBack(now, what, which)) })
    },
  }
  const scenes = scenesOf(reading)
  const subjectScene = kind === 'SCENE' ? scenes.find(({ place }) => place === 0) : undefined
  const subject: Id | undefined = kind === 'PERSON' ? reading.parts.people[0]?.id : undefined
  const subjectPerson = kept.people.find((person) => person.id === subject)

  return (
    <main className="flex flex-1 flex-col">
      <fieldset disabled={isDone} className="gutter min-w-0 flex-1 pt-8 pb-14">
        <legend className="sr-only">What {from} suggests</legend>
        <div className="grid max-w-[1000px] grid-cols-[minmax(0,1fr)] gap-12 wrap-anywhere">
          <header>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-lg">From {from}, {dayOf(at)}<LanguageMark language={suggestion.language} /></p>
            <h1 className={story || session ? 'sr-only' : 'mt-1 font-display text-hero'}>{title}</h1>
            {story && (
              <>
                <EditableText singleLine label="Title of the story" value={story.title} className="mt-1 font-display text-hero"
                  onChange={(next) => edit(({ story: now }) => ({ story: now && { ...now, title: next } }))} />
                {story.premise && <p className="mt-3 text-read whitespace-pre-line"><StoryText>{story.premise}</StoryText></p>}
                {story.tone && <p className="mt-2 text-lg whitespace-pre-line text-mute"><StoryText>{story.tone}</StoryText></p>}
              </>
            )}
            {!story && session && (
              <EditableText singleLine label="Title of the session" value={session.title} className="mt-1 font-display text-hero"
                onChange={(next) => edit(({ session: now }) => ({ session: now && { ...now, title: next } }))} />
            )}
            {incomplete && <p className="mt-6 rounded-panel bg-panel px-5 py-4 font-semibold text-warn">Somebody or something in this was removed. It will be left out.</p>}
          </header>

          {subjectScene && <SubjectScene {...subjectScene} editing={editing} />}
          {subjectPerson && (
            <article className="rounded-panel bg-panel p-5 sm:p-7">
              <PersonPreview person={subjectPerson} game={game} onChange={(next) => editing.onPerson({ ...next, id: subjectPerson.id })} />
            </article>
          )}
          <People title={story ? 'Who is in it' : 'Who comes with it'} people={kept.people.filter((person) => person !== subjectPerson)} editing={editing} />
          <Secrets secrets={kept.secrets} editing={editing} />
          {session && (
            <SessionWords session={session} titled={story !== null}
              onChange={(patch) => edit(({ session: now }) => ({ session: now && { ...now, ...patch } }))} />
          )}
          <Scenes scenes={scenes.filter((scene) => scene !== subjectScene)} editing={editing} />
        </div>
      </fieldset>
      <KeepBar>
        <div role="status" className="empty:absolute">
          {reading.version !== reading.openedAt && <News from={from} news={newsOf(reading)} />}
        </div>
        {keep.isError && !(hasStatus(keep.error, 409) && reading.version !== keep.variables.version) && (
          <ErrorNote error={keep.error} title="It is not kept yet" className="p-0!" />
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button look="go" className="min-h-13 px-7 text-lg" onClick={() => void keepIt()} disabled={isDone}>
            {isDone ? 'Keeping it' : keep.isError && !hasStatus(keep.error, 409) ? 'Try again' : 'Keep it'}
          </Button>
          <Button className="min-h-13 px-7 text-lg" onClick={discardIt} disabled={isDone}>Not this</Button>
          <p className="ml-2.5 text-mute max-sm:hidden">You can change everything later, too.</p>
        </div>
      </KeepBar>
    </main>
  )
}

const MENTIONED = 3

function News({ from, news }: { from: string; news: string[] }) {
  const more = news.length - MENTIONED
  const show = () => document.querySelector('[data-added]')?.scrollIntoView({ block: 'start' })
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-bold text-known">{from} added something since you opened this. Have a look before you keep it.</p>
        {news.length > 0 && <p className="line-clamp-2">New: {news.slice(0, MENTIONED).join(', ')}{more > 0 && ` and ${more} more`}</p>}
      </div>
      {news.length > 0 && <Button onClick={show}>Show me</Button>}
    </div>
  )
}
