import { useState } from 'react'
import type { Battlefield, Combatant, DamageTrack, Id } from '@/api/contract'
import { Facts, factsOfAttacks, initiativeText } from '@/features/play/Sheet'
import { Button, Dialog, Part } from '@/ui'
import { isAlly, isPlayer, isPool, levelAfterPress } from './battle'
import { Conditions } from './Conditions'
import { DamageBoxes } from './DamageBoxes'
import { FaceOf } from './FaceOf'
import { TwoKinds } from './TwoKinds'
import { isGraded } from './graded'
import { Points } from './Points'
import { Standing } from './Standing'
import type { BattleActions } from './useBattleActions'

const stepLabel = (track: DamageTrack, step: number) => {
  const name = track.levels[step - 1]
  return `${track.label} ${step}${name ? `, ${name}` : ''}${step === track.outAt && track.decides !== false ? ', out of the fight' : ''}`
}

const Track = ({ track, level, onSet }: { track: DamageTrack; level: number; onSet: (level: number) => void }) => {
  const named = track.levels.some(Boolean)
  return (
    <div className="mt-3.5" role="group" aria-label={track.label}>
      <p className="mb-1.5 flex min-h-7 items-center justify-between gap-3">
        <span><b>{track.label}</b> {named ? track.levels[level - 1] ?? '' : `${level} of ${track.outAt}`}</span>
        {level > 0 && <button type="button" onClick={() => onSet(0)} className="-my-2 min-h-11 min-w-11 px-1 text-right font-semibold underline underline-offset-4">Heal<span className="sr-only"> {track.label}</span></button>}
      </p>
      <Part name="DamageBoxes" usual={DamageBoxes} with={{
        legend: [], onPress: (step) => onSet(levelAfterPress(level, step)),
        boxes: track.levels.map((name, index) => ({ name, mark: index < level ? 'GRAVER' : 'EMPTY', label: stepLabel(track, index + 1) })),
      }} />
    </div>
  )
}

interface Props { combatant: Combatant; portraitId: Id | null; battlefield: Battlefield; players: string; actions: BattleActions; onTalk: (personId: Id) => void; /** Missing when nobody can say what they carry. */ onSearch?: (combatantId: Id) => void; onBack: () => void }

export const Selected = ({ combatant, portraitId, battlefield, players, actions, onTalk, onSearch, onBack }: Props) => {
  const [leaving, setLeaving] = useState(false)
  const { id, name, personId, profile, damage, attacks, hidden, out } = combatant
  const facts = [
    ...factsOfAttacks(attacks),
    ...(profile?.numbers ?? []),
    ...(profile?.initiative ? [{ label: 'Initiative', value: initiativeText(profile.initiative) }] : []),
  ]
  return (
    <section aria-label={name} className="rounded-panel bg-panel px-4.5 py-4">
      <div className="flex items-center justify-between gap-3">
        <FaceOf combatant={combatant} portraitId={portraitId} className="size-13" />
        <h3 className="min-w-0 flex-1 font-display text-heading wrap-anywhere">{name}</h3>
        <Button look="quiet" className="shrink-0 px-0!" onClick={onBack}>Back to the turns</Button>
      </div>
      {isPlayer(combatant) && <p className="mt-1 text-mute">The player keeps their own sheet.</p>}
      {isAlly(combatant) && <p className="mt-1 text-mute">Fights alongside the {players}.</p>}
      {profile?.tracks.map((track) => isGraded(track) ? <TwoKinds key={track.key} track={track} combatant={combatant} actions={actions} />
        : isPool(track) ? <Points key={track.key} track={track} combatant={combatant} actions={actions} />
          : <Track key={track.key} track={track} level={damage[track.key] ?? 0} onSet={(level) => void actions.setDamage(id, track.key, level)} />)}
      <Conditions combatant={combatant} known={battlefield.conditions} actions={actions} />
      <div className="mt-4 flex flex-wrap gap-2">
        {personId && out && onSearch && <Button icon="look" onClick={() => onSearch(id)}>What they carry</Button>}
        {personId && <Button onClick={() => onTalk(personId)}>What they say</Button>}
        {personId && <Button onClick={() => void actions.setHidden(id, !hidden)}>{hidden ? 'Reveal' : 'Hide'}</Button>}
        <Button onClick={() => void actions.setOut(id, !out)}>{out ? 'Back in' : 'Out of the fight'}</Button>
        {personId && <Button onClick={() => void actions.takeSide(id, isAlly(combatant) ? 'FOES' : 'PLAYERS')}>{isAlly(combatant) ? `Turn against the ${players}` : `Join the ${players}`}</Button>}
        {personId && <Button onClick={() => setLeaving(true)}>Take off the map</Button>}
      </div>
      {hidden && <p className="mt-2 text-[15px] text-mute">Only you can see them. The table screen shows nothing.</p>}
      <Standing combatant={combatant} battle={actions.battle} measure={battlefield.measure} />
      <Facts facts={facts} />
      <Dialog open={leaving} onClose={() => setLeaving(false)} title={`Take ${name} off the map?`}
        actions={<>
          <Button look="go" onClick={() => void actions.leave(id)}>Take them off</Button>
          <Button onClick={() => setLeaving(false)}>Leave them</Button>
        </>}>
        <p>They are gone from this fight, with everything you noted about them here. They stay in your story.</p>
      </Dialog>
    </section>
  )
}
