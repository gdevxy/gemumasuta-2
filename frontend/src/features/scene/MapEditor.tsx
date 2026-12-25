import { useState } from 'react'
import type { BattleMap, Fight, Ground, Id, PieceKind } from '@/api/contract'
import { useStory } from '@/app/story'
import { useRemoval } from '@/editing'
import { Button, classes, EditableText, IconButton, MapPiece, Portrait, useToast } from '@/ui'
import { addPiece, freeCell, growBy, type Item, LARGEST, moveBy, PIECE_NAMES, removeItem, resizeMap, SMALLEST, turn } from './map'
import { MapBoard, type Tool } from './MapBoard'

const KINDS = Object.keys(PIECE_NAMES) as PieceKind[]
const GROUNDS: Record<Ground, string> = {
  CONCRETE: 'Concrete',
  ASPHALT: 'Asphalt',
  TILE: 'Tiles',
  WOOD: 'Wood',
  GRASS: 'Grass',
  METAL: 'Metal',
}

export function MapEditor({ fight, suggested, onChange }: { fight: Fight; suggested: Id[]; onChange: (fight: Fight) => void }) {
  const { world } = useStory()
  const toast = useToast()
  const [tool, setTool] = useState<Tool>('MOVE')
  const [selected, setSelected] = useState<Item | null>(null)

  const remove = (item: Item) => {
    onChange(removeItem(fight, item))
    setSelected(null)
    toast('Taken off the map', { undo: () => onChange(fight) })
  }
  const draw = (next: Fight) => {
    onChange(next)
    setSelected({ type: 'piece', index: next.map.pieces.length - 1 })
  }
  const choose = (next: Tool) => {
    setTool(next)
    setSelected(null)
  }

  return (
    <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 rounded-panel bg-panel p-3">
        <Toolbox tool={tool} onChoose={choose} />
        <MapBoard
          fight={fight}
          players={world.campaign.players}
          tool={tool}
          selected={selected}
          onSelect={setSelected}
          onDraw={draw}
          onChange={onChange}
          onRemove={remove}
        />
        <div className="mt-3 flex min-h-11 flex-wrap items-center gap-1.5">
          {selected ? (
            <SelectionControls fight={fight} item={selected} onChange={onChange} onRemove={() => remove(selected)} />
          ) : tool === 'MOVE' ? (
            <p className="text-mute">Drag anything to move it, or choose something to draw.</p>
          ) : (
            <>
              <p className="mr-2 text-mute">Draw on the map with a drag.</p>
              <Button icon="add" onClick={() => draw(addPiece(fight, { kind: tool, ...freeCell(fight), w: 1, h: 1 }))}>
                Put one in the middle
              </Button>
            </>
          )}
        </div>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
        <Foes fight={fight} suggested={suggested} onChange={onChange} onSelect={setSelected} onRemove={(index) => remove({ type: 'foe', index })} />
        <MapSettings fight={fight} onChange={onChange} onSelect={setSelected} />
      </div>
    </div>
  )
}

function Toolbox({ tool, onChoose }: { tool: Tool; onChoose: (tool: Tool) => void }) {
  return (
    <div role="group" aria-label="What to draw" className="mb-3 flex flex-wrap gap-1.5">
      {(['MOVE', ...KINDS] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={tool === option}
          onClick={() => onChoose(option)}
          className={classes(
            'inline-flex min-h-11 items-center gap-2 rounded-control px-3.5 font-semibold',
            tool === option ? 'bg-ink text-ground' : 'bg-soft hover:bg-soft-strong',
          )}
        >
          {option !== 'MOVE' && (
            <svg aria-hidden="true" viewBox="0 0 1 1" className="size-5 overflow-hidden">
              <MapPiece piece={{ kind: option, x: 0, y: 0, w: 1, h: 1 }} />
            </svg>
          )}
          {option === 'MOVE' ? 'Move' : PIECE_NAMES[option]}
        </button>
      ))}
    </div>
  )
}

function SelectionControls({ fight, item, onChange, onRemove }: { fight: Fight; item: Item; onChange: (fight: Fight) => void; onRemove: () => void }) {
  const piece = item.type === 'piece' ? fight.map.pieces[item.index] : undefined
  const shift = (dx: number, dy: number) => () => onChange(moveBy(fight, item, dx, dy))
  const grow = (dw: number, dh: number) => () => onChange(growBy(fight, item.index, dw, dh))
  return (
    <>
      <div role="group" aria-label="Move it" className="flex gap-1.5">
        <IconButton filled icon="back" label="Move left" onClick={shift(-1, 0)} />
        <IconButton filled icon="up" label="Move up" onClick={shift(0, -1)} />
        <IconButton filled icon="down" label="Move down" onClick={shift(0, 1)} />
        <IconButton filled icon="forward" label="Move right" onClick={shift(1, 0)} />
      </div>
      {piece && (
        <>
          <Stepper label="Wide" value={piece.w} onLess={grow(-1, 0)} onMore={grow(1, 0)} />
          <Stepper label="Deep" value={piece.h} onLess={grow(0, -1)} onMore={grow(0, 1)} />
          <Button className="px-4!" onClick={() => onChange(turn(fight, item.index))}>
            Turn
          </Button>
        </>
      )}
      <IconButton filled icon="remove" label="Take it off the map" onClick={onRemove} />
    </>
  )
}

function Stepper({
  label,
  value,
  onLess,
  onMore,
  lowest = 1,
  highest = Infinity,
}: {
  label: string
  value: number
  onLess: () => void
  onMore: () => void
  lowest?: number
  highest?: number
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-control bg-soft">
      <IconButton icon="minus" label={`${label}: less`} onClick={onLess} disabled={value <= lowest} />
      <output className="min-w-16 text-center font-semibold tabular-nums">
        {label} {value}
      </output>
      <IconButton icon="add" label={`${label}: more`} onClick={onMore} disabled={value >= highest} />
    </div>
  )
}

function Foes({
  fight,
  suggested,
  onChange,
  onSelect,
  onRemove,
}: {
  fight: Fight
  suggested: Id[]
  onChange: (fight: Fight) => void
  onSelect: (item: Item) => void
  onRemove: (index: number) => void
}) {
  const { world } = useStory()
  const { isRemoved } = useRemoval()
  const people = world.people.filter(({ id }) => !isRemoved(id))
  const [first, second] = [people.filter(({ id }) => suggested.includes(id)), people.filter(({ id }) => !suggested.includes(id))]

  const place = (personId: Id) => {
    const person = people.find(({ id }) => id === personId)
    if (!person) return
    const twins = fight.foes.filter((foe) => foe.personId === personId).length
    const name = person.group || twins > 0 ? `${person.name} ${twins + 1}` : person.name
    onChange({ ...fight, foes: [...fight.foes, { personId, name, ...freeCell(fight) }] })
    onSelect({ type: 'foe', index: fight.foes.length })
  }

  return (
    <section className="rounded-panel bg-panel p-4">
      <h3 className="font-display text-heading">Against them</h3>
      <ul className="mt-2">
        {fight.foes.map((foe, index) => {
          const person = people.find(({ id }) => id === foe.personId)
          return (
            <li key={index} className="flex items-center gap-3 border-b border-line py-1.5">
              <Portrait person={person ?? foe} className="size-10 shrink-0 rounded-token!" />
              <span className="min-w-0 flex-1 leading-tight">
                <EditableText
                  singleLine
                  label="Name on the map"
                  value={foe.name}
                  onChange={(name) => onChange({ ...fight, foes: fight.foes.map((other, at) => (at === index ? { ...other, name } : other)) })}
                  className="font-bold"
                />
                {person && person.name !== foe.name && <span className="text-[15px] text-mute">{person.name}</span>}
              </span>
              <IconButton icon="remove" label={`Take ${foe.name} off the map`} onClick={() => onRemove(index)} />
            </li>
          )
        })}
      </ul>
      {people.length === 0 ? (
        <p className="mt-2 text-mute">Add people to your story first, then place them here.</p>
      ) : (
        <select
          aria-label="Place someone"
          value=""
          onChange={(event) => place(event.target.value)}
          className="mt-3 min-h-12 w-full rounded-control bg-soft px-4 font-bold [&_option]:bg-sheet"
        >
          <option value="">Place someone</option>
          {[...first, ...second].map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      )}
    </section>
  )
}

function MapSettings({ fight, onChange, onSelect }: { fight: Fight; onChange: (fight: Fight) => void; onSelect: (item: Item | null) => void }) {
  const { map } = fight
  const resize = (size: Partial<Pick<BattleMap, 'width' | 'height'>>) => {
    onSelect(null)
    onChange(resizeMap(fight, { ...map, ...size }))
  }
  const addSpot = () => {
    onChange({ ...fight, playerSpots: [...fight.playerSpots, freeCell(fight)] })
    onSelect({ type: 'spot', index: fight.playerSpots.length })
  }
  return (
    <section className="grid content-start gap-3 rounded-panel bg-panel p-4">
      <h3 className="font-display text-heading">The ground</h3>
      <div className="flex flex-wrap gap-1.5">
        <Stepper label="Width" value={map.width} lowest={SMALLEST.width} highest={LARGEST.width} onLess={() => resize({ width: map.width - 1 })} onMore={() => resize({ width: map.width + 1 })} />
        <Stepper label="Height" value={map.height} lowest={SMALLEST.height} highest={LARGEST.height} onLess={() => resize({ height: map.height - 1 })} onMore={() => resize({ height: map.height + 1 })} />
      </div>
      <fieldset className="grid grid-cols-3 gap-1.5">
        <legend className="sr-only">Surface</legend>
        {(Object.keys(GROUNDS) as Ground[]).map((ground) => (
          <label
            key={ground}
            className={classes(
              'grid min-h-14 cursor-pointer content-end overflow-hidden rounded-[min(var(--round-panel),12px)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)',
              map.ground === ground && 'shadow-[0_0_0_3px_var(--accent)]',
            )}
            style={{ background: `var(--map-${ground.toLowerCase()})` }}
          >
            <input type="radio" name="ground" className="sr-only" checked={map.ground === ground} onChange={() => onChange({ ...fight, map: { ...map, ground } })} />
            <span className="px-2 py-1 text-[15px] font-semibold">{GROUNDS[ground]}</span>
          </label>
        ))}
      </fieldset>
      <Button icon="add" onClick={addSpot} className="justify-self-start">
        Place for a player
      </Button>
    </section>
  )
}
