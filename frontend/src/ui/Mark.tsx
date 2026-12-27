import { classes } from './classes'
import {
  BRAIN, DRAGON, DRAGON_SCRATCH, FULL_FIELD, NODES, SMALL_BRAIN, SMALL_DRAGON, SMALL_FIELD, SMALL_NODES, SMALL_TRACES, TRACES,
} from './markLines'

/** The mark of Gemumasuta in the colours of the page: the dragon in the accent, the circuit in the ink. `alive` lets light run along the circuit, and the landing screen ends at a `place`. */
export const Mark = ({ className, alive = false, place = false }: { className?: string; alive?: boolean; place?: boolean }) => (
  <svg viewBox={SMALL_FIELD} aria-hidden="true" data-landing-place={place ? 'small' : undefined} className={classes('mark shrink-0', alive && 'mark-alive', className)}>
    <path d={SMALL_DRAGON} fillRule="evenodd" className="mark-dragon fill-accent" />
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d={SMALL_BRAIN} strokeWidth="22" />
      <path d={SMALL_TRACES.join('')} strokeWidth="16" />
      {alive && SMALL_TRACES.map((line) => <path key={line} d={line} pathLength={1} strokeWidth="16" className="mark-light" />)}
    </g>
    <g fill="currentColor">{SMALL_NODES.map(([x, y]) => <circle key={y} cx={x} cy={y} r="20" className="mark-node" />)}</g>
  </svg>
)

/** Every line of it, for where there is room. */
export const FullMark = ({ className }: { className?: string }) => (
  <svg viewBox={FULL_FIELD} aria-hidden="true" data-landing-place="full" fill="none" strokeLinecap="round" className={classes('shrink-0', className)}>
    <path d={DRAGON.join('')} strokeWidth="4.4" strokeMiterlimit="12" className="stroke-accent" />
    <path d={DRAGON_SCRATCH} className="fill-accent" />
    <g stroke="currentColor" strokeLinejoin="round">
      <path d={BRAIN.join('')} strokeWidth="7.2" />
      <path d={TRACES.join('')} strokeWidth="4" />
      {NODES.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="6.4" strokeWidth="3.8" />)}
    </g>
  </svg>
)
