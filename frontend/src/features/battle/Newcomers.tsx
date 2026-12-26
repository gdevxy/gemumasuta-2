import { useState } from 'react'
import type { Person } from '@/api/contract'
import { Disclosure, useToast } from '@/ui'
import { nameOfNewcomer } from './battle'
import type { BattleActions } from './useBattleActions'

/** Somebody nobody expected. They stay hidden until the game master shows them. */
export const Newcomers = ({ people, actions, onCome }: { people: Person[]; actions: BattleActions; onCome: (combatantId: string) => void }) => {
  const toast = useToast()
  const [arriving, setArriving] = useState(false)
  if (people.length === 0) return null
  const join = async (person: Person) => {
    const before = new Set(actions.battle.combatants.map(({ id }) => id))
    const name = nameOfNewcomer(person, actions.battle.combatants)
    setArriving(true)
    const answer = await actions.join(person.id, name)
    setArriving(false)
    const newcomer = answer?.combatants.find(({ id }) => !before.has(id))
    if (!newcomer) return
    toast(`${name} is on the map, hidden from the table`)
    onCome(newcomer.id)
  }
  return (
    <Disclosure title="Somebody joins the fight">
      <ul className="grid gap-1">
        {people.map((person) => (
          <li key={person.id}>
            <button type="button" disabled={arriving} onClick={() => void join(person)} className="min-h-11 w-full rounded-control bg-soft px-3.5 text-left font-semibold hover:bg-soft-strong disabled:opacity-60">{person.name}</button>
          </li>
        ))}
      </ul>
    </Disclosure>
  )
}
