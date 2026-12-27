import type { Person } from '@/api/contract'
import { Button, EditableText, Icon, Portrait, StoryText } from '@/ui'
import type { WorldMove } from './worldMoves'

interface Props {
  moves: WorldMove[]
  people: Person[]
  onChange: (move: WorldMove) => void
  onAccept: (move: WorldMove) => void
  onTakeBack: (move: WorldMove) => void
  onDrop: (move: WorldMove) => void
}

const MoveRow = ({ move, person, onChange, onAccept, onTakeBack, onDrop }: Omit<Props, 'moves' | 'people'> & { move: WorldMove; person: Person | undefined }) => {
  const isTrue = move.factId !== null
  return (
    <li className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 gap-y-1 overflow-hidden rounded-panel bg-panel sm:grid-cols-[84px_minmax(0,1fr)_auto]">
      {person
        ? <Portrait person={person} className="h-27 w-full self-stretch max-sm:row-span-2 max-sm:h-36" />
        : <span className="grid h-full min-h-20 place-items-center bg-soft text-mute max-sm:row-span-2"><Icon name="world" size={34} /></span>}
      {isTrue
        ? <p className="py-3 pr-4 text-lg"><StoryText>{move.text}</StoryText></p>
        : <EditableText className="py-3 pr-4 text-lg" label="What happens" value={move.text} onChange={(text) => onChange({ ...move, text })} />}
      <div className="flex flex-wrap items-center gap-2 pr-3 pb-3 sm:py-3">
        {isTrue
          ? <>
            <b className="flex items-center gap-1.5 text-known"><Icon name="check" size={19} />True</b>
            <Button look="quiet" onClick={() => onTakeBack(move)}>Take it back</Button>
          </>
          : <>
            <Button look="go" disabled={move.text.trim() === '' || move.saving} onClick={() => onAccept(move)}>Make it true</Button>
            <Button disabled={move.saving} onClick={() => onDrop(move)}>No</Button>
          </>}
      </div>
    </li>
  )
}

export const Moves = ({ moves, people, ...actions }: Props) => (
  <ul className="grid gap-1.5">
    {moves.map((move) => <MoveRow key={move.key} move={move} person={people.find(({ id }) => id === move.personId)} {...actions} />)}
  </ul>
)
