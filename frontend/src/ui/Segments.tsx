import { type ReactNode, useId } from 'react'
import { classes } from './classes'

export interface Segment<Value extends string> { value: Value; name: string; mark?: ReactNode }

interface Props<Value extends string> {
  legend: ReactNode
  segments: readonly Segment<Value>[]
  chosen: Value | null
  onChoose: (value: Value) => void
  className?: string
}

/** One of a few, all of them in sight. */
export function Segments<Value extends string>({ legend, segments, chosen, onChoose, className }: Props<Value>) {
  const group = useId()
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 flex items-center gap-2 font-semibold">{legend}</legend>
      <div className={classes('grid gap-1 rounded-[min(var(--round-panel),18px)] bg-field p-1 inset-ring inset-ring-line', className ?? 'auto-cols-fr grid-flow-col')}>
        {segments.map(({ value, name, mark }) => (
          <label key={value} className={classes(
            'relative flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-[min(var(--round-panel),14px)] px-2 text-center sm:px-3.5 leading-tight font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)',
            value === chosen ? 'bg-ink text-ground' : 'text-mute hover:bg-soft hover:text-ink',
          )}>
            <input type="radio" name={group} className="sr-only" checked={value === chosen} onChange={() => onChoose(value)} />
            {mark}{name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
