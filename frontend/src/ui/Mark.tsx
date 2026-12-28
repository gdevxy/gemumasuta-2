import type { CSSProperties, ReactNode } from 'react'
import { classes } from './classes'
import { FullFire, SmallFire, Sparks } from './fire'
import {
  BRAIN, DRAGON, DRAGON_SCRATCH, FULL_FIELD, NODES, SMALL_BRAIN, SMALL_DRAGON, SMALL_FIELD, SMALL_NODES, SMALL_TRACES, TRACES,
} from './markLines'
import { type RoundLengths, useWaking } from './waking'

const SMALL_ROUNDS: RoundLengths = { first: 3600, again: 2700 }
const FULL_ROUNDS: RoundLengths = { first: 4800, again: 3700 }

/** What lies over the mark while it is awake. Every round starts anew. */
const Round = ({ round, lengths, children }: { round: number; lengths: RoundLengths; children: ReactNode }) => round > 0 && (
  <g key={round} className={classes('awake', round > 1 && 'again')} style={{ '--round': `${round === 1 ? lengths.first : lengths.again}ms` } as CSSProperties}>
    {children}
  </g>
)

interface MarkProps {
  className?: string
  /** The loading screen ends here. */
  place?: boolean
  /** Wakes only for whoever points at it. For screens where somebody reads aloud. */
  calm?: boolean
}

/** The mark of Gemumasuta in the colours of the page: the dragon in the accent, the circuit in the ink. It wakes with the link or area it stands in. */
export const Mark = ({ className, place = false, calm = false }: MarkProps) => {
  const { ref, round } = useWaking(SMALL_ROUNDS, calm)
  return (
    <svg ref={ref} viewBox={SMALL_FIELD} aria-hidden="true" data-landing-place={place ? 'small' : undefined} fill="none" strokeLinecap="round" strokeLinejoin="round"
      className={classes('mark shrink-0 overflow-visible', className)}>
      <g className={classes(round === 1 && 'dimmed')}>
        <path d={SMALL_DRAGON} fillRule="evenodd" className="fill-accent" />
        <g stroke="currentColor">
          <path d={SMALL_BRAIN} strokeWidth="22" />
          <path d={SMALL_TRACES.join('')} strokeWidth="16" />
        </g>
        <g fill="currentColor">{SMALL_NODES.map(([x, y]) => <circle key={y} cx={x} cy={y} r="20" />)}</g>
      </g>
      <Round round={round} lengths={SMALL_ROUNDS}>
        <SmallFire ignites={round === 1} />
        <Sparks count={6} radius={11} />
      </Round>
    </svg>
  )
}

/** Every line of it, for where there is room. */
export const FullMark = ({ className }: { className?: string }) => {
  const { ref, round } = useWaking(FULL_ROUNDS, false)
  return (
    <svg ref={ref} viewBox={FULL_FIELD} aria-hidden="true" data-landing-place="full" fill="none" strokeLinecap="round" className={classes('shrink-0 overflow-visible', className)}>
      <g className={classes(round === 1 && 'dimmed')}>
        <path d={DRAGON.join('')} strokeWidth="4.4" strokeMiterlimit="12" className="stroke-accent" />
        <path d={DRAGON_SCRATCH} className="fill-accent" />
        <g stroke="currentColor" strokeLinejoin="round">
          <path d={BRAIN.join('')} strokeWidth="7.2" />
          <path d={TRACES.join('')} strokeWidth="4" />
          {NODES.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="6.4" strokeWidth="3.8" />)}
        </g>
      </g>
      <Round round={round} lengths={FULL_ROUNDS}>
        <FullFire ignites={round === 1} />
        <Sparks count={12} radius={3.4} />
      </Round>
    </svg>
  )
}
