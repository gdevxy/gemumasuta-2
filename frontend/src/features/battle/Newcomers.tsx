import { useState } from 'react'
import type { Person, Side } from '@/api/contract'
import { classes, Disclosure, useToast } from '@/ui'
import { nameOfNewcomer } from './battle'
import type { BattleActions } from './useBattleActions'

const SIDES: { side: Side; word: string }[] = [{ side: 'FOES', word: 'Against' }, { side: 'PLAYERS', word: 'Alongside' }]

/** Somebody nobody expected. A foe stays hidden until the game master shows them, an ally comes in beside the players. */
export const Newcomers = ({ people, players, actions, onCome }: { people: Person[]; players: string; actions: BattleActions; onCome: (combatantId: string) => void }) => {
  const toast = useToast()
  const [side, setSide] = useState<Side>('FOES')
  const [arriving, setArriving] = useState(false)
  if (people.length === 0) return null
  const join = async (person: Person) => {
    const before = new Set(actions.battle.combatants.map(({ id }) => id))
    const name = nameOfNewcomer(person, actions.battle.combatants)
    setArriving(true)
    const answer = await actions.join(person.id, name, side)
    setArriving(false)
    const newcomer = answer?.combatants.find(({ id }) => !before.has(id))
    if (!newcomer) return
    toast(newcomer.side === 'FOES' ? `${name} is on the map, hidden from the table` : `${name} fights alongside the ${players}`)
    onCome(newcomer.id)
  }
  return (
    <Disclosure title="Somebody joins the fight">
      <div role="group" aria-label="Which side" className="mb-2 grid grid-cols-2 gap-1">
        {SIDES.map(({ side: one, word }) => (
          <button key={one} type="button" aria-pressed={side === one} onClick={() => setSide(one)}
            className={classes('min-h-11 rounded-control px-2 py-1.5 leading-tight font-bold', side === one ? 'bg-ink text-ground' : 'bg-soft hover:bg-soft-strong')}>{word} the {players}</button>
        ))}
      </div>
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
