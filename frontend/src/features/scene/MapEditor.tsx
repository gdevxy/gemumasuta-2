import { useState } from 'react'
import type { BattleMap, Fight, Ground, Id } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { useSpaces } from '@/api/ruleset'
import { useStory } from '@/app/story'
import { useRemoval } from '@/editing'
import { Button, classes, EditableText, IconButton, Portrait, Select, useToast } from '@/ui'
import { draw, freeCell, GROUNDS, type Item, LARGEST, lastDrawn, removeItem, resizeMap, SMALLEST, type SpaceOf, type Tool, withCurrent } from './map'
import { MapBoard } from './MapBoard'
import { Palette } from './Palette'
import { PlacePicture } from './PlacePicture'
import { SelectionControls } from './SelectionControls'
import { Stepper } from './Stepper'

export function MapEditor({ fight, suggested, onChange, onPicture }: { fight: Fight; suggested: Id[]; onChange: (fight: Fight) => void; onPicture: (picture: Id | null) => void }) {
  const { world, game } = useStory()
  const { things, grounds } = game.battlefield.scenery
  const spaces = useSpaces(game.key, world.people.filter(({ id }) => fight.foes.some(({ personId }) => personId === id)))
  const toast = useToast()
  const [tool, setTool] = useState<Tool>('MOVE')
  const [selected, setSelected] = useState<Item | null>(null)

  const remove = (item: Item) => {
    onChange(removeItem(fight, item))
    setSelected(null)
    toast('Taken off the map', { undo: () => { onChange(fight); setSelected(null) } })
  }
  const keepDrawn = (next: Fight) => {
    onChange(next)
    setSelected(lastDrawn(next, tool))
  }
  const choose = (next: Tool) => {
    setTool(next)
    setSelected(null)
  }

  const spaceOf = (personId: Id) => spaces.get(personId) ?? 1

  return (
    <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 rounded-panel bg-panel p-3">
        <Palette things={things} ground={grounds[0] ?? 'CONCRETE'} tool={tool} onChoose={choose} />
        <MapBoard
          fight={fight}
          players={world.campaign.players}
          spaceOf={spaceOf}
          portraitOf={(personId) => world.people.find(({ id }) => id === personId)?.portraitId ?? null}
          picture={fight.map.pictureId && pictureUrl(fight.map.pictureId)}
          tool={tool}
          selected={selected}
          onSelect={setSelected}
          onDraw={keepDrawn}
          onChange={onChange}
          onRemove={remove}
        />
        <div className="sticky bottom-0 z-10 -mx-3 -mb-3 flex min-h-17 flex-wrap items-center gap-1.5 rounded-b-panel bg-sheet p-3">
          {selected ? (
            <SelectionControls spaceOf={spaceOf} grounds={grounds} fight={fight} item={selected} onChange={onChange} onRemove={() => remove(selected)} />
          ) : tool === 'MOVE' ? (
            <p className="text-mute">Drag anything to move it, or choose something to put on the map.</p>
          ) : (
            <>
              <p className="mr-2 text-mute">Tap the map to put it down, or drag to choose its size.</p>
              <Button icon="add" onClick={() => keepDrawn(draw(fight, tool, { ...freeCell(fight), w: 1, h: 1 }))}>
                Put one in the middle
              </Button>
            </>
          )}
        </div>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
        <Foes fight={fight} suggested={suggested} onChange={onChange} onSelect={setSelected} onRemove={(index) => remove({ type: 'foe', index })} />
        <MapSettings spaceOf={spaceOf} grounds={grounds} fight={fight} onChange={onChange} onPicture={onPicture} onSelect={setSelected} />
      </div>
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
        <Select
          aria-label="Place someone"
          value=""
          onChange={(event) => place(event.target.value)}
          className="mt-3 rounded-control bg-soft pl-4 font-bold"
        >
          <option value="">Place someone</option>
          {[...first, ...second].map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
      )}
    </section>
  )
}

function MapSettings({ spaceOf, grounds, fight, onChange, onPicture, onSelect }: { spaceOf: SpaceOf; grounds: Ground[]; fight: Fight; onChange: (fight: Fight) => void; onPicture: (picture: Id | null) => void; onSelect: (item: Item | null) => void }) {
  const { map } = fight
  const [smallest, largest] = map.pictureId ? [map, map] : [SMALLEST, LARGEST]
  const resize = (size: Partial<Pick<BattleMap, 'width' | 'height'>>) => {
    onSelect(null)
    onChange(resizeMap(fight, { ...map, ...size }, spaceOf))
  }
  const addSpot = () => {
    onChange({ ...fight, playerSpots: [...fight.playerSpots, freeCell(fight)] })
    onSelect({ type: 'spot', index: fight.playerSpots.length })
  }
  return (
    <section className="grid content-start gap-3 rounded-panel bg-panel p-4">
      <h3 className="font-display text-heading">The ground</h3>
      <div className="flex flex-wrap gap-1.5">
        <Stepper label="Width" value={map.width} lowest={smallest.width} highest={largest.width} onLess={() => resize({ width: map.width - 1 })} onMore={() => resize({ width: map.width + 1 })} />
        <Stepper label="Height" value={map.height} lowest={smallest.height} highest={largest.height} onLess={() => resize({ height: map.height - 1 })} onMore={() => resize({ height: map.height + 1 })} />
      </div>
      <fieldset className="grid grid-cols-3 gap-1.5">
        <legend className="sr-only">Surface</legend>
        {withCurrent(grounds, map.ground).map((ground) => (
          <label
            key={ground}
            className={classes(
              'grid min-h-17 cursor-pointer content-end overflow-hidden rounded-[min(var(--round-panel),12px)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)',
              map.ground === ground && 'shadow-[0_0_0_3px_var(--accent)]',
            )}
            style={{ background: `var(--map-${ground.toLowerCase()})` }}
          >
            <input type="radio" name="ground" className="sr-only" checked={map.ground === ground} onChange={() => onChange({ ...fight, map: { ...map, ground } })} />
            <span className="bg-panel px-2 py-1 text-[15px] font-semibold">{GROUNDS[ground]}</span>
          </label>
        ))}
      </fieldset>
      <PlacePicture map={map} onChange={onPicture} />
      <Button icon="add" onClick={addSpot} className="justify-self-start">
        Place for a player
      </Button>
    </section>
  )
}
