import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Evening, Id, Scene } from '@/api/contract'
import { explain } from '@/api/client'
import { useResetEvening, useStartBattle } from '@/api/play'
import { useCurrentSession, useStory } from '@/app/story'
import { Pins } from '@/features/books/Pins'
import { MusicNow, MusicOffer, useClearOfDock } from '@/features/music'
import { passagesOf, voicesOf } from '@/speech'
import { frontOf } from '@/faces'
import { Backdrop, Busy, Button, ErrorNote, useToast } from '@/ui'
import { Elsewhere } from './Elsewhere'
import { type AfterFight, answeredBefore, learnables, searchFor } from './evening'
import { Learned } from './Learned'
import { Opening } from './Opening'
import { PersonDrawer } from './PersonDrawer'
import { SceneRail } from './SceneRail'
import { SceneStage } from './SceneStage'
import { Surprise } from './Surprise'
import { useEveningActions } from './useEveningActions'
import { usePlaces } from './usePlaces'
import { useReplies } from './useReplies'
import { useWords } from './useWords'
import { PeopleStrip, WhosHere } from './WhosHere'
import { Words } from './Words'
import './play.css'

export const RunningEvening = ({ evening: known }: { evening: Evening }) => {
  const { world, game } = useStory()
  const session = useCurrentSession()
  const navigate = useNavigate()
  const toast = useToast()
  const actions = useEveningActions(known)
  const { evening } = actions
  const reset = useResetEvening(session.id)
  const startBattle = useStartBattle(evening)
  const words = useWords(session.id, actions)
  const replies = useReplies(session.id, evening.currentSceneId)
  const [personId, setPersonId] = useState<Id | null>(null)
  const [showingOpening, setShowingOpening] = useState(false)

  const whereTheyAre = useRef(evening.currentSceneId)
  useEffect(() => { whereTheyAre.current = evening.currentSceneId }, [evening.currentSceneId])

  const glance = useRef<HTMLElement>(null)
  useClearOfDock(glance)

  const scene = session.scenes.find(({ id }) => id === evening.currentSceneId)
  const atOpening = showingOpening || !scene
  const hasOpening = [session.recap, session.opening].some((text) => text.trim() !== '')

  const enter = (sceneId: Id) => {
    setShowingOpening(false)
    window.scrollTo({ top: 0 })
    if (sceneId !== evening.currentSceneId) void actions.enter(sceneId)
  }
  const places = usePlaces(session.id, (place, askedIn) => {
    if (askedIn === whereTheyAre.current) enter(place.id)
    else toast(`${place.name} is ready`)
  })
  const fight = async (at: Scene) => {
    if (evening.battleId) return navigate(`/sessions/${session.id}/fight/${evening.battleId}`)
    try {
      const battle = await startBattle.mutateAsync(at.id)
      return await navigate(`/sessions/${session.id}/fight/${battle.id}`)
    } catch (error) {
      toast(`The fight did not start. ${explain(error)}`)
    }
  }
  const startAgain = () => reset.mutate(undefined, { onError: (error) => toast(explain(error)) })

  const fightButton = (at: Scene, className: string) => (at.fight ?? evening.battleId) && (
    <Button look="go" icon="swords" className={className} disabled={startBattle.isPending} onClick={() => void fight(at)}>
      {evening.battleId ? 'Back to the fight' : 'Start the fight'}
    </Button>
  )
  const { afterFight } = (useLocation().state ?? {}) as { afterFight?: AfterFight }
  const search = afterFight && afterFight.lying.length > 0 ? searchFor(afterFight.lying) : undefined
  const likelyIn = (at: Scene) => (search && at.id === afterFight?.sceneId && !answeredBefore(evening.cues, at.id, search) ? search : undefined)
  const present = (at: Scene) => at.people.flatMap((id) => world.people.find((person) => person.id === id) ?? [])
  const shown = scene ?? session.scenes[0]
  const voices = voicesOf(scene ? passagesOf(scene.readAloud, present(scene), world.people) : [])

  return (
    <>
      <Backdrop mood={shown?.mood} atmosphere={shown?.atmosphere} pictureId={shown?.pictureId} seed={shown?.id} />
      <main className="gutter grid flex-1 grid-cols-[minmax(0,1fr)] items-start gap-x-[clamp(20px,3.2vw,56px)] md:max-wide:gap-y-4 max-md:in-data-room:gap-y-4 pt-4 pb-24 wrap-anywhere md:grid-cols-[minmax(0,1fr)_300px] wide:grid-cols-[210px_minmax(0,1fr)_minmax(290px,350px)] wide:pt-5">
        <SceneRail evening={evening} scenes={session.scenes} timeline={session.timeline} atOpening={atOpening} hasOpening={hasOpening}
          onOpening={() => setShowingOpening(true)} onScene={enter} onElsewhere={() => places.setOpen(true)} onHour={(hour) => void actions.setHour(hour)} />
        <div className={atOpening ? 'min-w-0 md:col-span-2' : 'min-w-0'}>
          {!atOpening && <MusicOffer sessionId={session.id} scene={scene} during="SCENE" className="mt-4" />}
          {places.draft.startedAt !== null && (
            <div className="mt-4"><Busy what={`Writing ${places.typed.trim() || 'the place'}`} hint="Keep them talking, you'll go there as soon as it is ready." startedAt={places.draft.startedAt} onStop={places.draft.stop} /></div>
          )}
          {places.draft.startedAt === null && places.draft.error !== null && (
            <ErrorNote className="mt-4" error={places.draft.error} title="The place was not written" onRetry={() => places.setOpen(true)} />
          )}
          {atOpening || !scene
            ? <Opening session={session} evening={evening} onScene={enter} onStartAgain={startAgain} />
            : <SceneStage key={scene.id} sessionId={session.id} scene={scene} evening={evening}
              onRead={(upTo) => void actions.read(scene.id, upTo)} onMoment={() => words.takeAMoment(scene)}
              here={present(scene)} everyone={world.people}
              people={<PeopleStrip voices={voices} here={present(scene)} onOpen={setPersonId} />} fight={fightButton(scene, 'md:hidden')}>
              <div className="grid gap-2.5">
                {words.looseIn(scene.id, evening.cues).map((loose) => (
                  <Words key={loose.key} cue={loose.cue} fresh busy={loose.storing} onKeep={() => void words.keep(loose)} onThrowAway={() => words.drop(loose.key)} />
                ))}
                {evening.cues.filter(({ sceneId }) => sceneId === scene.id).toReversed().map((cue) => (
                  <Words key={cue.id} cue={cue} kept={cue.kept} onKeep={() => void actions.keep(cue.id)} onTake={(finds) => void actions.takeFinds(cue.id, finds)} onThrowAway={() => void actions.throwAway(cue.id)} />
                ))}
                <Surprise typed={words.typed} onType={words.setTyped} startedAt={words.draft.startedAt} error={words.draft.error}
                  onAsk={(prompt) => void words.ask(scene.id, prompt)} onStop={words.draft.stop} likely={likelyIn(scene)}
                  onNote={async (text) => { const noted = await actions.note(text); if (noted) toast('Written down for afterwards'); return noted }} />
              </div>
            </SceneStage>}
        </div>
        {!atOpening && (
          <aside ref={glance} aria-label="At a glance" className="grid grid-cols-[minmax(0,1fr)] gap-7 max-md:mt-9 md:sticky md:top-21 md:max-h-[calc(100dvh-6.25rem-var(--music-bar)-var(--music-corner))] md:overflow-y-auto md:p-1">
            {fightButton(scene, 'w-full min-h-15 font-display text-[27px]! max-md:hidden')}
            <Pins campaignId={world.campaign.id} titleClass="near-title" />
            <WhosHere voices={voices} here={present(scene)} elsewhere={world.people.filter(({ id }) => !scene.people.includes(id))} onOpen={setPersonId} />
            <MusicNow sessionId={session.id} scene={scene} during="SCENE" />
            <Learned items={learnables(world.secrets, session.scenes, evening, scene)} onSet={(secretId, learned) => void actions.setLearned(secretId, learned)} />
          </aside>
        )}
      </main>
      <Elsewhere open={places.open} typed={places.typed} onType={places.setTyped} onClose={() => places.setOpen(false)}
        onWrite={(brief) => void places.write(brief, evening.currentSceneId)}
        onEmpty={(name) => void places.addEmpty(name, scene?.mood ?? frontOf(game.key, game.battlefield.scenery.moods), evening.currentSceneId)} />
      <PersonDrawer person={world.people.find(({ id }) => id === personId)} campaignId={world.campaign.id} game={game} replies={replies} onClose={() => setPersonId(null)} />
    </>
  )
}
