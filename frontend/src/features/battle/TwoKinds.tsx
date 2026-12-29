import { useState } from 'react'
import type { Blow, Combatant } from '@/api/contract'
import type { BoxMark, DamageBox } from '@/faces'
import { IconButton, Part } from '@/ui'
import { Beside, useBeside } from './Beside'
import { BlowButton } from './BlowButton'
import { DamageBoxes } from './DamageBoxes'
import { type GradedTrack, type Harm, marksOn, type Marks } from './graded'
import type { BattleActions } from './useBattleActions'

const ONE = '1'
const HIGHEST = 999

const boxesOf = ({ label, levels, grades }: GradedTrack, { boxes, marked, grave }: Marks): DamageBox[] => {
  const words: Record<BoxMark, string> = { EMPTY: 'empty', LIGHTER: grades.lighter, GRAVER: grades.graver }
  return Array.from({ length: boxes }, (_, index) => {
    const mark = index < grave ? 'GRAVER' : index < marked ? 'LIGHTER' : 'EMPTY'
    return { mark, name: levels[index] ?? '', label: `${label} ${index + 1}, ${words[mark]}` }
  })
}

const legendOf = ({ grades }: GradedTrack, { marked, grave }: Marks) => [
  { mark: 'GRAVER' as const, word: grades.graver, count: grave },
  { mark: 'LIGHTER' as const, word: grades.lighter, count: marked - grave },
]

/** Two kinds of damage in the same boxes. Nobody has to halve or count anything, only to say how much it was and of which kind. */
export const TwoKinds = ({ track, combatant, actions }: { track: GradedTrack; combatant: Combatant; actions: BattleActions }) => {
  const { battle } = actions
  const { label, grades } = track
  const [typed, setTyped] = useState(ONE)
  const beside = useBeside(track, combatant, battle)
  const marks = marksOn(track, combatant)
  const amount = Number(typed)
  const alone = (change: number): Blow[] => (change === 0 ? [] : [{ combatantId: combatant.id, amount: change }])

  const strike = async (blows: Blow[], harm: Harm) => {
    setTyped(ONE)
    beside.clear()
    if (await actions.hurt(track.key, blows, { harm })) return
    setTyped((since) => (since === ONE ? typed : since))
    beside.restore()
  }
  const spend = async () => {
    await actions.hurt(track.key, alone(1), { harm: 'SPENT' })
  }
  const button = { track, battle, onStrike: (blows: Blow[], harm: Harm) => void strike(blows, harm) }

  return (
    <div className="mt-3.5" role="group" aria-label={label}>
      <div aria-live="polite" aria-atomic="true">
        <p className="mb-1.5"><b>{label}</b> {marks.boxes - marks.marked} of {marks.boxes} empty</p>
        <Part name="DamageBoxes" usual={DamageBoxes} with={{ boxes: boxesOf(track, marks), legend: legendOf(track, marks) }} />
      </div>
      <form className="mt-3 grid grid-cols-2 gap-1.5" onSubmit={(event) => event.preventDefault()}>
        <div className={track.decides === false ? 'flex items-center rounded-control bg-soft' : 'col-span-2 flex items-center rounded-control bg-soft'}>
          <IconButton icon="minus" label="Less" aria-disabled={amount <= 1 || undefined} className="aria-disabled:opacity-35" onClick={() => setTyped(String(Math.max(1, amount - 1)))} />
          <input inputMode="numeric" maxLength={3} autoComplete="off" aria-label="How much" value={typed}
            onChange={(event) => setTyped(event.target.value.replace(/\D/g, ''))} onFocus={(event) => event.target.select()} onBlur={() => amount === 0 && setTyped(ONE)}
            className="min-h-11 w-0 min-w-0 flex-1 rounded-control bg-field text-center font-display text-[27px]" />
          <IconButton icon="add" label="More" onClick={() => setTyped(String(Math.min(HIGHEST, amount + 1)))} />
        </div>
        {track.decides === false && (
          <BlowButton {...button} look="go" harm="SPENT" blows={alone(1)} onStrike={() => void spend()}>Spend 1<span className="sr-only"> {label}</span></BlowButton>
        )}
        <BlowButton {...button} usual look={track.decides === false ? 'plain' : 'go'} harm="LIGHTER" blows={beside.blowsOf(amount)}>{grades.lighter}</BlowButton>
        <BlowButton {...button} harm="GRAVER" blows={beside.blowsOf(amount)}>{grades.graver}</BlowButton>
        <BlowButton {...button} harm="LIGHTER" blows={beside.blowsOf(-amount)}>Heal {grades.lighter}</BlowButton>
        <BlowButton {...button} harm="GRAVER" blows={beside.blowsOf(-amount)}>Heal {grades.graver}</BlowButton>
      </form>
      <Beside {...beside} />
    </div>
  )
}
