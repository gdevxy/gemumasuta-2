import { type BoxMark, columnsFor, type DamageBoxesProps } from '@/faces'
import { classes } from '@/ui'

const GROUNDS: Record<BoxMark, string> = {
  EMPTY: 'bg-soft-strong',
  LIGHTER: 'bg-soft shadow-[inset_0_0_0_2px_var(--ink)]',
  GRAVER: 'bg-foe text-on-foe',
}

/** One stroke for the lighter kind and a cross for the graver one, as on paper. The second stroke is drawn when a box turns. */
const Marked = ({ mark, className }: { mark: BoxMark; className?: string }) => (
  <span className={classes('block rounded-[min(var(--round-panel),7px)] transition-colors duration-300', GROUNDS[mark], className)}>
    <svg viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" className="size-full">
      <path d="M6 18L18 6" pathLength="1" strokeDasharray="1 2" strokeDashoffset={mark === 'EMPTY' ? 1.5 : 0} className="transition-[stroke-dashoffset] duration-200" />
      <path d="M6 6L18 18" pathLength="1" strokeDasharray="1 2" strokeDashoffset={mark === 'GRAVER' ? 0 : 1.5} className="transition-[stroke-dashoffset] duration-300" />
    </svg>
  </span>
)

const Shown = ({ boxes, legend }: DamageBoxesProps) => (
  <>
    <div aria-hidden="true" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${columnsFor(boxes.length)}, minmax(0, 44px))` }}>
      {boxes.map(({ mark }, index) => <Marked key={index} mark={mark} className="h-9" />)}
    </div>
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      {legend.map(({ mark, word, count }) => (
        <li key={mark} className="flex items-center gap-1.5">
          <span aria-hidden="true"><Marked mark={mark} className="size-4.5" /></span>
          <span><b className="tabular-nums">{count}</b> {word}</span>
        </li>
      ))}
    </ul>
  </>
)

export const DamageBoxes = (props: DamageBoxesProps) => {
  const { boxes, onPress } = props
  if (!onPress) return <Shown {...props} />
  return (
    <div className={classes('grid gap-1', boxes.some(({ name }) => name) ? 'grid-cols-2' : 'grid-cols-[repeat(auto-fill,minmax(44px,1fr))]')}>
      {boxes.map(({ mark, name, label }, index) => {
        const step = index + 1
        const pressed = mark !== 'EMPTY'
        return (
          <button key={step} type="button" aria-label={label} aria-pressed={pressed} onClick={() => onPress(step)}
            className={classes('min-h-11 rounded-[min(var(--round-panel),10px)] px-2 font-bold leading-tight',
              pressed ? 'bg-foe text-on-foe' : 'bg-soft hover:bg-soft-strong')}>
            {name || step}
          </button>
        )
      })}
    </div>
  )
}
