import { type FormEvent, useRef, useState } from 'react'
import type { Battlefield, Blow, Combatant, Id } from '@/api/contract'
import { inUnits, modelOf, wallBefore } from '@/battleground'
import { Button, classes, IconButton, Select } from '@/ui'
import { type Aim, caughtBy, isSentBySomebody, largestOf, placeOf, WIDEST_LINE } from './aiming'
import { halfOf, isPlayer } from './battle'
import { BlowButton } from './BlowButton'
import { type Harm, isGraded } from './graded'
import type { Aiming } from './useAiming'
import type { BattleActions } from './useBattleActions'

type Share = 'whole' | 'half' | 'none'

const NEXT: Record<Share, Share> = { whole: 'half', half: 'none', none: 'whole' }
const WORDS: Record<Share, string> = { whole: 'All', half: 'Half', none: 'Nothing' }
const SHARE_LOOKS: Record<Share, string> = { whole: 'bg-ink text-ground', half: 'bg-soft-strong', none: 'bg-soft text-mute line-through' }
const LONGEST_NAME = 40

const Caught = ({ one, share, wall, onChange }: { one: Combatant; share: Share; wall: string | null; onChange: () => void }) => (
  <li>
    <button type="button" onClick={onChange} aria-label={`${one.name}: ${WORDS[share]}${wall ? `, behind ${wall}` : ''}`}
      className={classes('inline-flex min-h-11 items-center gap-2 max-lg:whitespace-nowrap rounded-control px-3 font-bold transition-colors', SHARE_LOOKS[share])}>
      {one.name}
      <span className="text-[15px] font-semibold opacity-80">{WORDS[share]}{wall && `, behind ${wall}`}</span>
    </button>
  </li>
)

const tracksOf = (caught: Combatant[]) => [...new Map(caught.flatMap(({ profile }) => profile?.tracks ?? []).map((track) => [track.key, track])).values()]

interface Props { aim: Aim; aiming: Aiming; battlefield: Battlefield; actions: BattleActions }

/** What the area that lies on the map is and does. It hurts everybody inside with one number. */
export const AreaBar = ({ aim, aiming, battlefield, actions }: Props) => {
  const { battle } = actions
  const [entered, setTyped] = useState<string | null>(null)
  const [shares, setShares] = useState<ReadonlyMap<Id, Share>>(new Map())
  const [chosenTrack, setTrack] = useState<string | null>(null)
  const place = placeOf(aim, battle)
  const caught = caughtBy(aim, battle)
  const players = caught.filter(isPlayer)
  const others = caught.filter((one) => !isPlayer(one))
  const tracks = tracksOf(others)
  const track = tracks.find(({ key }) => key === chosenTrack) ?? tracks[0]
  const typed = entered ?? (track && isGraded(track) ? '1' : '')
  const shareOf = (id: Id) => shares.get(id) ?? 'whole'
  const wallOf = (one: Combatant) => {
    const wall = wallBefore(battle.map, place, one)
    return wall && modelOf(wall).name.toLowerCase()
  }
  const amount = Number(typed)
  const blows = others
    .filter(({ id, profile }) => shareOf(id) !== 'none' && profile?.tracks.some((one) => one.key === track?.key && isGraded(one) === isGraded(track)))
    .map(({ id }) => ({ combatantId: id, amount: shareOf(id) === 'half' ? halfOf(amount) : amount }))

  const sending = useRef(false)
  const once = async (send: () => Promise<unknown>) => {
    if (sending.current) return
    sending.current = true
    if (await send()) aiming.finish(aim)
    sending.current = false
  }

  const hit = (event: FormEvent) => {
    event.preventDefault()
    strike(blows)
  }
  const strike = (sent: Blow[], harm?: Harm) => {
    const felt = sent.filter((blow) => blow.amount > 0)
    if (track === undefined || felt.length === 0) return
    void once(() => actions.hurt(track.key, felt, { area: true, harm }))
  }
  const lay = () => once(() => actions.lay({ ...place, id: aim.id, name: aim.name.trim() || 'Area' }))
  const lift = (areaId: Id) => once(() => actions.lift(areaId))

  return (
    <section aria-label="The area" className="grid grid-cols-[minmax(0,1fr)] gap-2.5 bg-sheet px-4 py-3 max-lg:border-t max-lg:border-line lg:rounded-panel">
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Name of the area" maxLength={LONGEST_NAME} value={aim.name} onChange={(event) => aiming.rename(event.target.value)}
          className="min-h-11 w-36 min-w-0 flex-1 rounded-control bg-transparent font-display text-heading hover:bg-field focus:bg-field sm:max-w-56" />
        <div role="group" aria-label="Size" className="flex items-center rounded-control bg-soft">
          <IconButton icon="minus" label="Smaller" disabled={aim.size <= 1} onClick={() => aiming.resize(aim.size - 1)} />
          <output className="min-w-14 text-center font-bold tabular-nums">{inUnits(battlefield.measure, aim.size * battlefield.measure.perSquare)}</output>
          <IconButton icon="add" label="Larger" disabled={aim.size >= largestOf(aim)} onClick={() => aiming.resize(aim.size + 1)} />
        </div>
        {aim.shape === 'LINE' && (
          <div role="group" aria-label="Width" className="flex items-center rounded-control bg-soft">
            <IconButton icon="minus" label="Narrower" disabled={aim.width <= 1} onClick={() => aiming.widen(aim.width - 1)} />
            <output className="min-w-18 text-center font-bold tabular-nums">{inUnits(battlefield.measure, aim.width * battlefield.measure.perSquare)} wide</output>
            <IconButton icon="add" label="Wider" disabled={aim.width >= WIDEST_LINE} onClick={() => aiming.widen(aim.width + 1)} />
          </div>
        )}
        {isSentBySomebody(aim) && (
          <label className="flex items-center gap-2"><span className="text-mute">From</span>
            <Select value={aim.from ?? ''} onChange={(event) => aiming.sendFrom(event.target.value || null)} className="max-w-44 rounded-control bg-soft pl-3 font-bold">
              {aim.from === null && <option value="">where it is</option>}
              {battle.combatants.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </label>
        )}
        <IconButton icon="close" label="Put the area away" className="ml-auto" onClick={aiming.stop} />
      </div>

      {caught.length === 0
        ? <p className="flex min-h-11 items-center text-mute">{aim.settled ? 'Nobody is inside.' : 'Touch the map where it goes.'}</p>
        : (
          <ul aria-label="Who is inside" className="flex items-center gap-1.5 max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 lg:flex-wrap">
            {others.map((one) => <Caught key={one.id} one={one} share={shareOf(one.id)} wall={wallOf(one)}
              onChange={() => setShares(new Map(shares).set(one.id, NEXT[shareOf(one.id)]))} />)}
            {players.length > 0 && <li className="px-1.5 max-lg:whitespace-nowrap"><b>{players.map(({ name }) => name).join(', ')}</b> <span className="text-mute">{players.length === 1 ? 'takes it' : 'take it'} on their own sheet</span></li>}
          </ul>
        )}

      <form onSubmit={hit} className="flex flex-wrap items-center gap-2">
        {others.length > 0 && <>
          <input inputMode="numeric" maxLength={3} autoComplete="off" placeholder="0" aria-label="How much for everybody inside" value={typed}
            onChange={(event) => setTyped(event.target.value.replace(/\D/g, ''))} className="min-h-11 w-18 rounded-control bg-field text-center font-display text-[27px]" />
          {tracks.length > 1 && (
            <Select aria-label="What it does" value={track?.key} onChange={(event) => setTrack(event.target.value)} className="rounded-control bg-soft pl-3 font-bold">
              {tracks.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
            </Select>
          )}
          {track && isGraded(track) ? (
            <div className="flex gap-2 max-sm:w-full">
              <BlowButton usual look="go" className="px-3.5! max-sm:flex-1" track={track} battle={battle} blows={blows} harm="LIGHTER" onStrike={strike}>{track.grades.lighter}</BlowButton>
              <BlowButton className="px-3.5! max-sm:flex-1" track={track} battle={battle} blows={blows} harm="GRAVER" onStrike={strike}>{track.grades.graver}</BlowButton>
            </div>
          ) : <Button type="submit" look={amount > 0 && blows.length > 0 ? 'go' : 'plain'}>Hit {blows.length}</Button>}
        </>}
        <Button onClick={() => void lay()}>{aim.id ? 'Keep it here' : 'Leave it on the map'}</Button>
        {aim.id && <Button onClick={() => aim.id && void lift(aim.id)}>Take it off</Button>}
        <p className="text-[15px] text-mute max-sm:hidden">{aim.id ? 'The players see it, unless it lies in the dark.' : 'Only you see it until you leave it on the map.'}</p>
      </form>
    </section>
  )
}
