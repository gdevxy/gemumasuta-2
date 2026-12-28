import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useAssistant } from '@/api/assistant'
import type { Battle, Combatant, Id } from '@/api/contract'
import { useBattle } from '@/api/play'
import { Loading, Trouble } from '@/app/states'
import { useCurrentSession, useStory } from '@/app/story'
import { Pins } from '@/features/books/Pins'
import { MusicButton, MusicOffer, useClearOfDock } from '@/features/music'
import { PersonDrawer } from '@/features/play/PersonDrawer'
import type { AfterFight } from '@/features/play/evening'
import { useReplies } from '@/features/play/useReplies'
import { Backdrop, ButtonLink, useToast } from '@/ui'
import { pictureUrl } from '@/api/illustration'
import { AreaOnMap, BattleMapView, type MapPlace, tokensOfBattle, useMapAhead } from '@/battleground'
import { AimLayer } from './AimLayer'
import { placeOf } from './aiming'
import { AreaBar } from './AreaBar'
import { isPlayer } from './battle'
import { ChosenBar } from './ChosenBar'
import { MapTools } from './MapTools'
import { Newcomers } from './Newcomers'
import { PlaceBar } from './PlaceBar'
import { Reserve } from './Reserve'
import { Search } from './Search'
import { SightLines } from './SightLines'
import { Selected } from './Selected'
import { ShowTable } from './ShowTable'
import { Texts } from './Texts'
import { TurnOrder } from './TurnOrder'
import { useAiming } from './useAiming'
import { useBattleActions } from './useBattleActions'
import { useBesideTheMap } from './useBesideTheMap'
import { useSidePanel } from './useSidePanel'
import { useUndoKey } from './useUndoKey'
import '@/features/play/play.css'

const RunningFight = ({ battle: known }: { battle: Battle }) => {
  const { world, game } = useStory()
  const session = useCurrentSession()
  const navigate = useNavigate()
  const toast = useToast()
  const actions = useBattleActions(known)
  const { battle, busy } = actions
  const aiming = useAiming(battle)
  const { aim } = aiming
  const replies = useReplies(session.id, battle.sceneId)
  const [chosenId, setChosenId] = useState<Id | null>(null)
  const [place, setPlace] = useState<MapPlace | null>(null)
  const [personId, setPersonId] = useState<Id | null>(null)
  const [searchedId, setSearchedId] = useState<Id | null>(null)
  const canSearch = useAssistant().data?.available === true

  const scene = session.scenes.find(({ id }) => id === battle.sceneId)
  const person = (id: Id | null) => world.people.find((one) => one.id === id)
  const portraitOf = (combatant: Combatant) => (isPlayer(combatant) ? combatant.portraitId : person(combatant.personId)?.portraitId) ?? null
  const selected = battle.combatants.find(({ id }) => id === (chosenId ?? battle.turnOf))
  const { ground, side, turns, details, showTurns, showDetails } = useSidePanel(chosenId, aim !== null)
  useClearOfDock(side)
  const besideTheMap = useBesideTheMap()
  const title = scene?.fight?.name || scene?.name || 'The fight'

  const undo = useCallback(async () => {
    if (battle.undo === null || busy) return
    if (await actions.undo(battle.undo)) toast(`Taken back: ${battle.undo}`)
  }, [actions, battle.undo, busy, toast])
  useUndoKey(() => void undo())
  const choosePlace = (chosen: MapPlace) => {
    const area = chosen.type === 'area' && battle.areas[chosen.index]
    setPlace(area ? null : chosen)
    if (area) aiming.open(area.id)
  }

  const end = async (ending: string) => {
    const lying: AfterFight = { sceneId: battle.sceneId, lying: battle.combatants.filter((one) => one.out && one.personId !== null && one.side === 'FOES').map(({ name }) => name) }
    if (!(await actions.end(ending))) return
    toast('The fight is over')
    await navigate(`/sessions/${session.id}/play`, { state: { afterFight: lying } })
  }

  const areaBar = aim && <AreaBar key={aim.id ?? aim.shape} aim={aim} aiming={aiming} battlefield={game.battlefield} actions={actions} />

  return (
    <>
      <Backdrop tone="quiet" mood={scene?.mood} atmosphere={scene?.atmosphere} pictureId={scene?.pictureId} seed={scene?.id} />
      <main className="gutter flex-1 pt-4 pb-24">
        <header className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="near-title mb-0! text-[clamp(30px,3.4vw,50px)]!">{title}</h1>
          <div className="flex flex-wrap gap-2">
            {scene && <MusicButton sessionId={session.id} scene={scene} during="FIGHT" />}
            <ShowTable tableCode={battle.tableCode} />
            <ButtonLink to={`/sessions/${session.id}/play`} className="bg-panel!">Back to the scene</ButtonLink>
          </div>
        </header>
        {scene && <MusicOffer sessionId={session.id} scene={scene} during="FIGHT" className="mb-3.5" />}
        <Pins campaignId={world.campaign.id} look="strip" className="-mx-1 mb-2.5" />
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4.5 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
          <div ref={ground} data-aiming={aim !== null} className="fight-ground scroll-mt-28 overflow-clip rounded-panel bg-panel sm:scroll-mt-18">
            <MapTools kinds={game.battlefield.areas} current={aim?.shape ?? null} undo={battle.undo} busy={busy} onUndo={() => void undo()}
              onAim={(kind) => {
                setPlace(null)
                if (aim?.shape === kind.shape) aiming.stop()
                else aiming.start(kind, selected?.id ?? null)
              }} />
            <BattleMapView map={battle.map} label={`Map: ${title}`} measure={game.battlefield.measure} tokens={tokensOfBattle(battle, portraitOf)}
              turnOf={battle.turnOf} selectedId={selected?.id ?? null} onSelect={setChosenId} onMove={(id, to) => void actions.move(id, to)}
              picture={battle.map.pictureId && pictureUrl(battle.map.pictureId)} selectedPlace={place} onSelectPlace={choosePlace}
              areas={battle.areas.filter(({ id }) => id !== aim?.id)} overlay={aim && <AimLayer aim={aim} aiming={aiming} battle={battle} />}>
              {aim && <AreaOnMap area={{ ...placeOf(aim, battle), name: aim.name }} map={battle.map} aiming />}
              {selected && !aim && <SightLines from={selected} battle={battle} />}
            </BattleMapView>
            {selected && chosenId && !place && !aim && <ChosenBar combatant={selected} portraitId={portraitOf(selected)} onDetails={showDetails} />}
            {!besideTheMap && areaBar}
            {place && !aim && <PlaceBar place={place} actions={actions} onClose={() => setPlace(null)} />}
          </div>
          <aside ref={side} aria-label="Who is fighting" className="grid min-w-0 gap-3.5 lg:sticky lg:row-span-2 lg:top-21 lg:max-h-[calc(100dvh-6.25rem-var(--music-bar)-var(--music-corner))] lg:overflow-y-auto">
            {besideTheMap && areaBar}
            {game.battlefield.pool && <Reserve pool={game.battlefield.pool} actions={actions} />}
            <div ref={turns} className="scroll-mt-28"><TurnOrder game={game} actions={actions} portraitOf={portraitOf} selectedId={selected?.id ?? null} onSelect={setChosenId} onTurn={() => setChosenId(null)} /></div>
            <Newcomers people={world.people} players={game.words.players} actions={actions} onCome={setChosenId} />
            {selected && <div ref={details} className="scroll-mt-28"><Selected key={selected.id} combatant={selected} portraitId={portraitOf(selected)} battlefield={game.battlefield} players={game.words.players} actions={actions} onTalk={setPersonId} onSearch={canSearch ? setSearchedId : undefined} onBack={showTurns} /></div>}
          </aside>
          <Texts fight={scene?.fight ?? null} round={battle.round} onEnd={end} />
        </div>
      </main>
      <PersonDrawer person={person(personId)} campaignId={world.campaign.id} game={game} replies={replies} onClose={() => setPersonId(null)} />
      <Search sessionId={session.id} sceneId={battle.sceneId} combatant={battle.combatants.find(({ id }) => id === searchedId)} onClose={() => setSearchedId(null)} />
    </>
  )
}

export const FightPage = () => {
  useMapAhead()
  const { battleId = '' } = useParams()
  const battle = useBattle(battleId)
  if (battle.data) return <RunningFight key={battle.data.id} battle={battle.data} />
  if (battle.isError) return <Trouble error={battle.error} onRetry={() => void battle.refetch()} />
  return <Loading />
}
