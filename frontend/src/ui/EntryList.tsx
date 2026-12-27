import type { ReactNode } from 'react'
import { ALONE } from './alone'
import { Button, IconButton } from './Button'
import { classes } from './classes'
import { removeAt, replaceAt } from './lists'
import { useToast } from './Toast'
import { useFocusAdded } from './useFocusAdded'

/** A list of small texts that can grow and shrink. Removing one can be undone. */
export function EntryList<T>({
  items,
  onChange,
  blank,
  addLabel,
  entryName,
  alone = false,
  children,
}: {
  items: T[]
  onChange: (items: T[]) => void
  blank: T
  addLabel: string
  /** One entry in the GM's words, such as "line". */
  entryName: string
  /** Never read out. */
  alone?: boolean
  children: (item: T, change: (item: T) => void) => ReactNode
}) {
  const toast = useToast()
  const [list, expectOne] = useFocusAdded<HTMLDivElement>(items.length)
  const add = () => {
    expectOne()
    onChange([...items, blank])
  }
  const remove = (index: number) => {
    onChange(removeAt(items, index))
    toast(`${entryName} removed`, { undo: () => onChange(items) })
  }
  return (
    <div ref={list} className="grid gap-1.5">
      {items.map((item, index) => (
        <div key={index} data-entry className={classes('flex items-start gap-2 rounded-panel bg-panel py-3 pr-2 pl-5', alone && ALONE)}>
          <div className="grid min-w-0 flex-1 gap-1.5 py-1.5">{children(item, (next) => onChange(replaceAt(items, index, next)))}</div>
          <IconButton icon="remove" label={`Remove ${entryName.toLowerCase()} ${index + 1}`} onClick={() => remove(index)} />
        </div>
      ))}
      <Button icon="add" className="mt-1.5 justify-self-start" onClick={add}>
        {addLabel}
      </Button>
    </div>
  )
}
