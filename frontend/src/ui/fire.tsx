import { type CSSProperties, useId } from 'react'
import {
  BRAIN, DRAGON, DRAGON_BODY, DRAGON_SCRATCH, NODES, SMALL_BRAIN, SMALL_DRAGON, SMALL_NODES, SMALL_TRACES, TRACES,
} from './markLines'

/** Whatever has a higher place begins a little later. */
export const later = (place: number) => ({ '--i': place }) as CSSProperties

const Lines = ({ all }: { all: readonly string[] }) => all.map((line, index) => <path key={line} d={line} pathLength={1} style={later(index)} />)
const Nodes = ({ all, radius }: { all: readonly (readonly [number, number])[]; radius: number }) =>
  all.map(([x, y], index) => <circle key={`${x} ${y}`} cx={x} cy={y} r={radius} style={later(index)} />)

const FIRE = [['--fire-1', 0], ['--fire-2', 0.34], ['--fire-3', 0.62], ['--fire-4', 1]] as const

const Paints = ({ id }: { id: string }) => (
  <defs>
    <linearGradient id={`${id}fire`} gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="150" y2="370">
      {FIRE.map(([colour, offset]) => <stop key={colour} offset={offset} style={{ stopColor: `var(${colour})` }} />)}
    </linearGradient>
    <linearGradient id={`${id}coals`} gradientUnits="userSpaceOnUse" x1="192" y1="120" x2="20" y2="330">
      <stop style={{ stopColor: 'var(--coal)' }} />
      <stop offset="1" style={{ stopColor: 'var(--coal-edge)' }} />
    </linearGradient>
  </defs>
)

const Circuit = ({ all, width }: { all: readonly string[]; width: number }) => (
  <>
    <g className="traces" strokeWidth={width}><Lines all={all} /></g>
    <g className="lights" strokeWidth={width}><Lines all={all} /></g>
  </>
)

/** Every line of the mark on fire. How it moves is in mark.css. */
export const FullFire = ({ ignites = true }: { ignites?: boolean }) => {
  const id = useId()
  return (
    <>
      {ignites && (
        <>
          <Paints id={id} />
          <path className="coals" d={DRAGON_BODY} fill={`url(#${id}coals)`} />
          <g className="dragon" stroke={`url(#${id}fire)`} strokeWidth="4.4" strokeMiterlimit="12"><Lines all={DRAGON} /></g>
          <path className="scratch" d={DRAGON_SCRATCH} fill={`url(#${id}fire)`} />
          <g className="brain" strokeWidth="7.2" strokeLinejoin="round"><Lines all={BRAIN} /></g>
        </>
      )}
      <g strokeLinejoin="round"><Circuit all={TRACES} width={4} /></g>
      <g className="nodes" strokeWidth="3.8"><Nodes all={NODES} radius={6.4} /></g>
    </>
  )
}

/** The same for the size of a finger. */
export const SmallFire = ({ ignites }: { ignites: boolean }) => {
  const id = useId()
  return (
    <>
      {ignites && (
        <>
          <Paints id={id} />
          <path className="scratch" d={SMALL_DRAGON} fill={`url(#${id}fire)`} fillRule="evenodd" />
          <g className="dragon" stroke={`url(#${id}fire)`} strokeWidth="14"><Lines all={[SMALL_DRAGON]} /></g>
          <g className="brain" strokeWidth="22"><Lines all={[SMALL_BRAIN]} /></g>
        </>
      )}
      <Circuit all={SMALL_TRACES} width={16} />
      <g className="nodes" strokeWidth="0"><Nodes all={SMALL_NODES} radius={20} /></g>
    </>
  )
}

/** Two steps that never fall into line, so that no two rise together. */
const emberAt = (index: number) => {
  const spread = (index * 0.7549) % 1
  const other = (index * 0.5698) % 1
  return {
    left: 4 + spread * 42, top: 24 + other * 62,
    flight: {
      '--drift': `${(spread * 60 - 42).toFixed(0)}px`, '--rise': `${(-90 - other * 130).toFixed(0)}px`,
      '--for': `${(1.9 + spread * 1.7).toFixed(2)}s`, '--wait': `${(0.5 + other * 1.6).toFixed(2)}s`,
    } as CSSProperties,
  }
}
const embers = (count: number) => Array.from({ length: count }, (_, index) => emberAt(index))

const EMBERS = 22

export const Embers = () => (
  <div className="embers">
    {embers(EMBERS).map(({ left, top, flight }, index) => (
      <i key={index} style={{ left: `${left.toFixed(1)}%`, top: `${top.toFixed(1)}%`, '--size': `${3 + ((index * 7) % 4)}px`, ...flight } as CSSProperties} />
    ))}
  </div>
)

/** Embers inside a drawing, whose fields are a little under 400 wide and high. */
export const Sparks = ({ count, radius }: { count: number; radius: number }) => (
  <g className="embers">
    {embers(count).map(({ left, top, flight }, index) => <circle key={index} cx={left * 3.8} cy={top * 3.8} r={radius} style={flight} />)}
  </g>
)
