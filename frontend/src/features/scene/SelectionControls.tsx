import type { Fight, Ground, Piece, PieceState, Room } from '@/api/contract'
import { beginningsOf, modelOf } from '@/battleground'
import { Button, CheckRow, EditableText, IconButton, Select } from '@/ui'
import { changePiece, changeRoom, GROUNDS, growBy, type Item, moveBy, type SpaceOf, turn, withCurrent } from './map'
import { Stepper } from './Stepper'

const AS_BUILT = 'AS_BUILT'
const HAS_VARIANTS: Piece['kind'][] = ['COVER', 'VEHICLE']

const PieceDetails = ({ piece, onChange }: { piece: Piece; onChange: (change: Partial<Piece>) => void }) => {
  const beginnings = beginningsOf(piece)
  const { name } = modelOf(piece)
  return (
    <div className="flex basis-full flex-wrap items-center gap-x-3 gap-y-2">
      <h3 className="font-display text-heading">{name}</h3>
      {beginnings.length > 0 && (
        <Select aria-label="When the fight begins" value={piece.state ?? AS_BUILT} className="rounded-control bg-soft pl-4 font-semibold"
          onChange={({ target }) => onChange({ state: target.value === AS_BUILT ? null : (target.value as PieceState) })}>
          {beginnings.map(({ label, state }) => <option key={label} value={state ?? AS_BUILT}>{label}</option>)}
        </Select>
      )}
      {HAS_VARIANTS.includes(piece.kind) && <Button className="px-4!" onClick={() => onChange({ variant: (piece.variant ?? 0) + 1 })}>Another look</Button>}
      <div className="min-w-0 flex-1 basis-64">
        <EditableText label="Note about it" placeholder="A note for you: what happens when they touch it?" value={piece.note} onChange={(note) => onChange({ note })} />
      </div>
    </div>
  )
}

const RoomDetails = ({ grounds, room, onChange }: { grounds: Ground[]; room: Room; onChange: (change: Partial<Room>) => void }) => (
  <div className="flex basis-full flex-wrap items-center gap-x-5 gap-y-2">
    <div className="min-w-0 flex-1 basis-48">
      <EditableText singleLine label="Name of the room" placeholder="Name this room, for you alone" value={room.name} onChange={(name) => onChange({ name })} className="font-display text-heading" />
    </div>
    <Select aria-label="Floor of the room" value={room.ground} className="rounded-control bg-soft pl-4 font-semibold" onChange={({ target }) => onChange({ ground: target.value as Ground })}>
      {withCurrent(grounds, room.ground).map((ground) => <option key={ground} value={ground}>{GROUNDS[ground]}</option>)}
    </Select>
    <CheckRow checked={room.unexplored} onChange={(unexplored) => onChange({ unexplored })}>Dark until a player walks in</CheckRow>
    <CheckRow checked={room.raised} onChange={(raised) => onChange({ raised })}>Higher than the rest</CheckRow>
  </div>
)

export function SelectionControls({ spaceOf, grounds, fight, item, onChange, onRemove }: { spaceOf: SpaceOf; grounds: Ground[]; fight: Fight; item: Item; onChange: (fight: Fight) => void; onRemove: () => void }) {
  const piece = item.type === 'piece' ? fight.map.pieces[item.index] : undefined
  const room = item.type === 'room' ? fight.map.rooms[item.index] : undefined
  const block = piece ?? room
  const shift = (dx: number, dy: number) => () => onChange(moveBy(fight, item, dx, dy, spaceOf))
  const grow = (dw: number, dh: number) => () => onChange(growBy(fight, item, dw, dh))
  return (
    <>
      {piece && <PieceDetails key={item.index} piece={piece} onChange={(change) => onChange(changePiece(fight, item.index, change))} />}
      {room && <RoomDetails grounds={grounds} key={item.index} room={room} onChange={(change) => onChange(changeRoom(fight, item.index, change))} />}
      <div role="group" aria-label="Move it" className="flex gap-1.5">
        <IconButton filled icon="back" label="Move left" onClick={shift(-1, 0)} />
        <IconButton filled icon="up" label="Move up" onClick={shift(0, -1)} />
        <IconButton filled icon="down" label="Move down" onClick={shift(0, 1)} />
        <IconButton filled icon="forward" label="Move right" onClick={shift(1, 0)} />
      </div>
      {block && (
        <>
          <Stepper label="Wide" value={block.w} onLess={grow(-1, 0)} onMore={grow(1, 0)} />
          <Stepper label="Deep" value={block.h} onLess={grow(0, -1)} onMore={grow(0, 1)} />
          <Button className="px-4!" onClick={() => onChange(turn(fight, item))}>Turn</Button>
        </>
      )}
      <IconButton filled icon="remove" label="Take it off the map" onClick={onRemove} />
    </>
  )
}
