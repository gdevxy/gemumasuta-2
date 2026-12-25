import type { ReactNode } from 'react'
import { Button, IconButton } from './Button'
import { removeAt, replaceAt } from './lists'
import { useToast } from './Toast'

/** A list of small texts that can grow and shrink. Removing one can be undone. */
export function EntryList<T>({
  items,
  onChange,
  blank,
  addLabel,
  entryName,
  children,
}: {
  items: T[]
  onChange: (items: T[]) => void
  blank: T
  addLabel: string
  /** One entry in the GM's words, such as "line". */
  entryName: string
  children: (item: T, change: (item: T) => void) => ReactNode
}) {
  const toast = useToast()
  const remove = (index: number) => {
    onChange(removeAt(items, index))
    toast(`${entryName} removed`, { undo: () => onChange(items) })
  }
  return (
    <div className="grid gap-1.5">
      {items.map((item, index) => (
        <div key={index} className="flex items-start gap-2 rounded-panel bg-panel py-3 pr-2 pl-5">
          <div className="grid min-w-0 flex-1 gap-1.5 py-1.5">{children(item, (next) => onChange(replaceAt(items, index, next)))}</div>
          <IconButton icon="remove" label={`Remove ${entryName.toLowerCase()} ${index + 1}`} onClick={() => remove(index)} />
        </div>
      ))}
      <Button icon="add" className="mt-1.5 justify-self-start" onClick={() => onChange([...items, blank])}>
        {addLabel}
      </Button>
    </div>
  )
}
