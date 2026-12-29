import { useId } from 'react'
import { type BoxMark, columnsFor, type DamageBoxesProps } from '@/faces'
import { classes } from '@/ui'
import { bloodOf, BOX } from './blood'

/** What it has suffered comes after the comma, and must not change how it bleeds. */
const boxIn = (label: string) => label.split(',')[0] ?? label

const Paper = ({ box, mark, className }: { box: string; mark: BoxMark; className?: string }) => {
  const seeping = useId()
  const { scratch, stain } = bloodOf(box)
  return (
    <span data-mark={mark} className={classes('blood-paper', className)}>
      <svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} preserveAspectRatio="none">
        <mask id={seeping} maskUnits="userSpaceOnUse" x="-10" y="-10" width={BOX.width + 20} height={BOX.height + 20}>
          <path d={scratch.line} className="blood-seeping" />
        </mask>
        <g className="blood-scratch">
          <path d={scratch.beside} className="blood-graze" />
          <path d={scratch.cut} className="blood-lip" />
          <path d={scratch.cut} className="blood-cut" />
        </g>
        <g mask={`url(#${seeping})`}>
          <path d={stain.wet} className="blood-wet" />
          <path d={stain.body} className="blood-body" />
          <path d={stain.pool} className="blood-pool" />
        </g>
      </svg>
    </span>
  )
}

/** Damage is blood in paper: a scratch, or a stain that has gone all the way through. */
export const DamageBoxes = ({ boxes, legend, onPress }: DamageBoxesProps) => onPress ? (
  <div className={classes('grid gap-1', boxes.some(({ name }) => name) ? 'grid-cols-2' : 'grid-cols-[repeat(auto-fill,minmax(44px,1fr))]')}>
    {boxes.map(({ mark, name, label }, index) => (
      <button key={index} type="button" aria-label={label} aria-pressed={mark !== 'EMPTY'} onClick={() => onPress(index + 1)} className="blood-step">{name || index + 1}</button>
    ))}
  </div>
) : (
  <>
    <div aria-hidden="true" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${columnsFor(boxes.length)}, minmax(0, 44px))` }}>
      {boxes.map(({ mark, label }, index) => <Paper key={index} box={boxIn(label)} mark={mark} className="h-9" />)}
    </div>
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      {legend.map(({ mark, word, count }) => (
        <li key={mark} className="flex items-center gap-1.5">
          <span aria-hidden="true"><Paper box={mark} mark={mark} className="h-4.5 w-5.5" /></span>
          <span><b className="tabular-nums">{count}</b> {word}</span>
        </li>
      ))}
    </ul>
  </>
)
