import { useState } from 'react'
import type { Blow, Combatant, CombatProfile, Id } from '@/api/contract'
import { Button, classes, Disclosure } from '@/ui'
import { halfOf, isPlayer } from './battle'
import type { BattleActions } from './useBattleActions'

type Track = CombatProfile['tracks'][number]
type Share = 'whole' | 'half'

const SHARES: { share: Share; name: string }[] = [{ share: 'whole', name: 'All' }, { share: 'half', name: 'Half' }]

/** Counts damage in points, for the one who was hit and for whoever stood beside them. */
export const Points = ({ track, combatant, actions }: { track: Track; combatant: Combatant; actions: BattleActions }) => {
  const [typed, setTyped] = useState('')
  const [others, setOthers] = useState<ReadonlyMap<Id, Share>>(new Map())
  const left = track.outAt - (combatant.damage[track.key] ?? 0)
  const amount = Number(typed)
  const near = actions.battle.combatants.filter((one) => one.id !== combatant.id && !isPlayer(one) && !one.out && one.profile?.tracks.some(({ key }) => key === track.key))

  const send = async (direction: 1 | -1) => {
    if (amount === 0) return
    const shares: [Id, Share][] = [[combatant.id, 'whole'], ...others]
    const blows: Blow[] = shares.map(([combatantId, share]) => ({ combatantId, amount: direction * (share === 'half' ? halfOf(amount) : amount) }))
    setTyped('')
    setOthers(new Map())
    if (await actions.hurt(track.key, blows.filter((blow) => blow.amount !== 0))) return
    setTyped((since) => since || typed)
    setOthers((since) => (since.size > 0 ? since : others))
  }
  const choose = (id: Id, share: Share) => setOthers((current) => {
    const next = new Map(current)
    if (current.get(id) === share) next.delete(id)
    else next.set(id, share)
    return next
  })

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
      {near.length > 0 && (
        <Disclosure title={others.size > 0 ? `With ${others.size} more` : 'Others as well'} className="mt-1.5 bg-soft!">
          <ul>
            {near.map(({ id, name }) => (
              <li key={id} role="group" aria-label={name} className="flex items-center gap-1.5 py-1">
                <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
                {SHARES.map(({ share, name: word }) => (
                  <button key={share} type="button" aria-pressed={others.get(id) === share} onClick={() => choose(id, share)}
                    className={classes('min-h-11 min-w-13 rounded-control px-2.5 font-bold', others.get(id) === share ? 'bg-ink text-ground' : 'bg-soft hover:bg-soft-strong')}>
                    {word}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
    </form>
  )
}
