import { IconButton } from '@/ui'

export function Stepper({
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
