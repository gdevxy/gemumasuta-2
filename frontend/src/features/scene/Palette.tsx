import { useState } from 'react'
import type { Ground, Thing } from '@/api/contract'
import { type Model, Preview, shelvesFor, useShelfPictures } from '@/battleground'
import { classes } from '@/ui'
import type { Tool } from './map'

const CHOICE = 'inline-flex min-h-11 items-center gap-2 rounded-control px-3.5 font-semibold'
const look = (chosen: boolean) => (chosen ? 'bg-ink text-ground' : 'bg-soft hover:bg-soft-strong')

const PLAIN: { tool: Tool; name: string }[] = [
  { tool: 'MOVE', name: 'Move' }, { tool: 'ROOM', name: 'Room with walls' }, { tool: 'FLOOR', name: 'Floor' },
]

const isSame = (tool: Tool, model: Model) => typeof tool !== 'string' && tool.kind === model.kind && tool.thing === model.thing

/** Everything that can be put on a map, shown as it will look there. */
export function Palette({ things, ground, tool, onChoose }: { things: Thing[]; ground: Ground; tool: Tool; onChoose: (tool: Tool) => void }) {
  const shelves = shelvesFor(things)
  const [shelf, setShelf] = useState(shelves[0]?.name)
  const models = shelves.find(({ name }) => name === shelf)?.models ?? []
  const pictures = useShelfPictures(models, ground)
  return (
    <div className="mb-3 grid gap-2">
      <div role="group" aria-label="What to do" className="flex flex-wrap gap-1.5">
        {PLAIN.map(({ tool: option, name }) => (
          <button key={name} type="button" aria-pressed={tool === option} onClick={() => onChoose(option)} className={classes(CHOICE, look(tool === option))}>
            {name}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Kinds of things" className="flex flex-wrap gap-x-4">
        {shelves.map(({ name }) => (
          <button key={name} type="button" aria-pressed={shelf === name} onClick={() => setShelf(name)}
            className={classes('min-h-11 border-b-3 px-0.5 font-semibold', shelf === name ? 'border-ink' : 'border-transparent text-mute hover:text-ink')}>
            {name}
          </button>
        ))}
      </div>
      <div role="group" aria-label={shelf} className="flex flex-wrap gap-1.5">
        {models.map((model) => (
          <button key={model.name} type="button" aria-pressed={isSame(tool, model)} onClick={() => onChoose(model)}
            className={classes('grid w-24 content-between justify-items-center gap-1 rounded-[min(var(--round-panel),12px)] p-1.5 text-[15px] font-semibold', look(isSame(tool, model)))}>
            <span className="grid h-14 w-full place-items-center overflow-hidden rounded-[min(var(--round-panel),8px)]"><Preview model={model} picture={pictures.get(model.name)} /></span>
            {model.name}
          </button>
        ))}
      </div>
    </div>
  )
}
