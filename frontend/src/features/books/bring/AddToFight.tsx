import { type ReactNode, useState } from 'react'
import { useParams } from 'react-router'
import { explain } from '@/api/client'
import type { Fight, Id, Person, Scene, Session } from '@/api/contract'
import { useBattle, useBattleCommands, useEvening } from '@/api/play'
import { useMaybeSession } from '@/app/story'
import { useRemoval, useSceneEditor } from '@/editing'
import { nameOfNewcomer } from '@/features/battle/battle'
import { withFoes } from '@/features/scene/map'
import { Stepper } from '@/features/scene/Stepper'
import { Button, SectionTitle, Select, StoryText } from '@/ui'

const MOST = 12

/** The fight that is running comes first, then those that are prepared. Without any there is nothing to offer. */
export function AddToFight({ person }: { person: Person }) {
  const session = useMaybeSession()
  return session && <InSession key={session.id} session={session} person={person} />
}

type SceneWithFight = Scene & { fight: Fight }

function InSession({ session, person }: { session: Session; person: Person }) {
  const { sceneId } = useParams()
  const { isRemoved } = useRemoval()
  const evening = useEvening(session.id)
  const [chosen, setChosen] = useState<Id | null>(null)
  const prepared = session.scenes.filter((scene): scene is SceneWithFight => scene.fight !== null && !isRemoved(scene.id))
  if (evening.isPending) return null
  if (evening.data?.battleId) return <Running battleId={evening.data.battleId} person={person} />
  const here = chosen ?? sceneId ?? evening.data?.currentSceneId
  const scene = prepared.find(({ id }) => id === here) ?? prepared[0]
  if (!scene) return null
  return (
    <Prepared key={scene.id} sessionId={session.id} scene={scene} person={person}>
      {prepared.length > 1 && (
        <Select aria-label="Which fight" value={scene.id} onChange={(event) => setChosen(event.target.value)} className="min-h-[46px] min-w-0 flex-1 basis-52 rounded-control bg-soft px-3 font-semibold">
          {prepared.map(({ id, name, fight }) => <option key={id} value={id}>{fight.name || name}</option>)}
        </Select>
      )}
    </Prepared>
  )
}

const howMany = (count: number, name: string) => (count === 1 ? `${name} is` : `${count} of ${name} are`)

function Prepared({ sessionId, scene: stored, person, children }: { sessionId: Id; scene: SceneWithFight; person: Person; children: ReactNode }) {
  const { change, flush } = useSceneEditor(sessionId, stored)
  return (
    <HowMany where={children ? 'In one of the fights you prepared' : <>In the fight you prepared: <StoryText>{stored.fight.name || stored.name}</StoryText></>} choice={children} onAdd={async (count) => {
      change(({ fight }) => ({ fight: fight && withFoes(fight, person, count) }))
      await flush()
      return `${howMany(count, person.name)} in the fight. Move them on the map of the scene.`
    }} />
  )
}

function Running({ battleId, person }: { battleId: Id; person: Person }) {
  const battle = useBattle(battleId).data
  const { join } = useBattleCommands(battleId)
  if (!battle) return null
  return (
    <HowMany where="In the fight that is running" onAdd={async (count) => {
      let { combatants } = battle
      for (let come = 0; come < count; come++) {
        try {
          ({ combatants } = await join.mutateAsync({ personId: person.id, name: nameOfNewcomer({ ...person, group: person.group || count > 1 }, combatants), side: 'FOES' }))
        } catch (error) {
          return come === 0 ? `Nobody joined. ${explain(error)}` : `Only ${come} of ${count} joined. ${explain(error)}`
        }
      }
      return `${howMany(count, person.name)} on the map, hidden from the table until you reveal them.`
    }} />
  )
}

function HowMany({ where, choice, onAdd }: { where: ReactNode; choice?: ReactNode; onAdd: (count: number) => Promise<string> }) {
  const [count, setCount] = useState(1)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  const add = async () => {
    setBusy(true)
    setSaid(await onAdd(count))
    setBusy(false)
  }
  return (
    <section className="grid gap-3 rounded-panel bg-soft p-5">
      <div>
        <SectionTitle as="h3" icon="swords" className="font-display text-heading">Add to the fight</SectionTitle>
        <p className="mt-1 text-mute">{where}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {choice}
        <Stepper label="How many" value={count} highest={MOST} onLess={() => setCount(count - 1)} onMore={() => setCount(count + 1)} />
        <Button look="go" icon="add" disabled={busy} onClick={() => void add()}>Add {count === 1 ? 'one' : count}</Button>
      </div>
      <p role="status" aria-live="polite" className="font-semibold empty:hidden">{said}</p>
    </section>
  )
}
