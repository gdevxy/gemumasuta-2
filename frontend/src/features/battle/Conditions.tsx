import { type FormEvent, useState } from 'react'
import type { Combatant } from '@/api/contract'
import { Button, classes, Disclosure } from '@/ui'
import type { BattleActions } from './useBattleActions'

const LONGEST = 40

/** What is wrong with them besides damage: the words of the game, or any other. */
export const Conditions = ({ combatant, known, actions }: { combatant: Combatant; known: string[]; actions: BattleActions }) => {
  const [typed, setTyped] = useState('')
  const { id, marks } = combatant
  const set = (condition: string, on: boolean) => actions.setCondition(id, condition, on)
  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!typed.trim()) return
    setTyped('')
    if (!await set(typed.trim(), true)) setTyped((since) => since || typed)
  }
  return (
    <div className="mt-4">
      {marks.length > 0 && (
        <ul aria-label="Conditions" className="mb-1.5 flex flex-wrap gap-1.5">
          {marks.map((mark) => (
            <li key={mark}>
              <button type="button" aria-label={`${mark}, end it`} onClick={() => void set(mark, false)} className="inline-flex min-h-11 items-center gap-2 rounded-control bg-ink px-3.5 font-bold text-ground">
                {mark}<span aria-hidden="true" className="text-lg/none">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Disclosure title="Add a condition" className="bg-soft!">
        <div className="flex flex-wrap gap-1.5">
          {known.filter((condition) => !marks.includes(condition)).map((condition) => (
            <button key={condition} type="button" onClick={() => void set(condition, true)} className={classes('min-h-11 rounded-control bg-soft px-3 font-semibold hover:bg-soft-strong')}>{condition}</button>
          ))}
        </div>
        <form onSubmit={(event) => void add(event)} className="mt-2 flex gap-1.5">
          <input aria-label="Another condition" placeholder="Something else" maxLength={LONGEST} value={typed} onChange={(event) => setTyped(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-control bg-field px-3" />
          <Button type="submit" className="px-3.5!">Add</Button>
        </form>
      </Disclosure>
    </div>
  )
}
