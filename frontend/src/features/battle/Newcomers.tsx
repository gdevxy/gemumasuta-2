import type { Person } from '@/api/contract'
import { Select, useToast } from '@/ui'
import type { BattleActions } from './useBattleActions'

const nameFor = ({ id, name, group }: Person, { battle }: BattleActions) => {
  const twins = battle.combatants.filter(({ personId }) => personId === id).length
  return group || twins > 0 ? `${name} ${twins + 1}` : name
}

/** Somebody nobody expected. They stay hidden until the game master shows them. */
export const Newcomers = ({ people, actions, onCome }: { people: Person[]; actions: BattleActions; onCome: (combatantId: string) => void }) => {
  const toast = useToast()
  if (people.length === 0) return null
  const join = async (personId: string) => {
    const person = people.find(({ id }) => id === personId)
    if (!person) return
    const before = new Set(actions.battle.combatants.map(({ id }) => id))
    const name = nameFor(person, actions)
    const answer = await actions.join(personId, name)
    const newcomer = answer?.combatants.find(({ id }) => !before.has(id))
    if (!newcomer) return
    toast(`${name} is on the map, hidden from the table`)
    onCome(newcomer.id)
  }
  return (
    <Select aria-label="Somebody joins the fight" value="" onChange={(event) => void join(event.target.value)} className="rounded-control bg-panel pl-4 font-bold">
      <option value="">Somebody joins the fight</option>
      {people.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </Select>
  )
}
