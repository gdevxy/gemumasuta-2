import { changesOf, conditionOf, type MapPlace, modelOf } from '@/battleground'
import { Button, IconButton } from '@/ui'
import type { BattleActions } from './useBattleActions'

/** What can happen to the thing or the room the game master touched on the map. */
export const PlaceBar = ({ place, actions, onClose }: { place: MapPlace; actions: BattleActions; onClose: () => void }) => {
  const { pieces, rooms } = actions.battle.map
  const piece = place.type === 'piece' ? pieces[place.index] : undefined
  const room = place.type === 'room' ? rooms[place.index] : undefined
  if (!piece && !room) return null
  const name = piece ? [modelOf(piece).name, conditionOf(piece)].filter(Boolean).join(', ') : room?.name || 'A room'
  return (
    <section aria-label={name} className="sticky bottom-(--music-bar) z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-sheet px-4 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <h3 className="font-display text-heading">{name}</h3>
        {piece?.note && <p>{piece.note}</p>}
        {room && <p className="text-mute">{room.unexplored
          ? 'Dark on the table screen. It opens by itself when a player walks in.'
          : 'The players can see it.'}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {piece && changesOf(piece).map(({ label, state }) => (
          <Button key={label} onClick={() => void actions.changeThing(place.index, state)}>{label}</Button>
        ))}
        {room && <Button onClick={() => void actions.setUnexplored(place.index, !room.unexplored)}>{room.unexplored ? 'Show it to them' : 'Make it dark again'}</Button>}
        <IconButton icon="close" label="Done with it" onClick={onClose} />
      </div>
    </section>
  )
}
