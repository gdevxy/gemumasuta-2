import { useState } from 'react'
import type { Combatant, DamageTrack } from '@/api/contract'
import { Button, classes } from '@/ui'
import { Beside, useBeside } from './Beside'
import type { BattleActions } from './useBattleActions'

/** Counts damage in points, for the one who was hit and for whoever stood beside them. */
export const Points = ({ track, combatant, actions }: { track: DamageTrack; combatant: Combatant; actions: BattleActions }) => {
  const [typed, setTyped] = useState('')
  const beside = useBeside(track, combatant, actions.battle)
  const { others } = beside
  const left = track.outAt - (combatant.damage[track.key] ?? 0)
  const amount = Number(typed)

  const send = async (direction: 1 | -1) => {
    if (amount === 0) return
    const blows = beside.blowsOf(direction * amount)
    setTyped('')
    beside.clear()
    if (await actions.hurt(track.key, blows)) return
    setTyped((since) => since || typed)
    beside.restore()
  }

  return (
    <form className="mt-3" role="group" aria-label={track.label} onSubmit={(event) => { event.preventDefault(); void send(1) }}>
      <p className="flex items-baseline gap-2">
        <span className="font-display text-[46px]">{left}</span>
        <span className="text-mute">of {track.outAt}</span> <b>{track.label}</b>
      </p>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-soft-strong" aria-hidden="true">
        <div className={classes('h-full transition-[width] duration-300', left <= track.outAt - track.badlyHurtAt ? 'bg-foe' : 'bg-known')} style={{ width: `${(Math.max(0, left) / track.outAt) * 100}%` }} />
      </div>
      <div className="mt-3 flex gap-1.5">
        <input inputMode="numeric" maxLength={3} autoComplete="off" placeholder="0" aria-label="How much" value={typed} onChange={(event) => setTyped(event.target.value.replace(/\D/g, ''))}
          className="min-h-11 w-18 min-w-0 rounded-control bg-field text-center font-display text-[27px]" />
        <Button type="submit" look={amount > 0 ? 'go' : 'plain'} className="flex-1 px-3!">{others.size > 0 ? `Hit ${others.size + 1}` : 'Hit'}</Button>
        <Button className="flex-1 px-3!" onClick={() => void send(-1)}>Heal</Button>
      </div>
      <Beside {...beside} />
    </form>
  )
}
