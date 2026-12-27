import type { CSSProperties, ReactNode } from 'react'
import type { Mood } from '@/api/contract'
import { pick } from './hash'

const INK = '#1b1240'
const WHITE = '#fffefa'
const RED = '#f0394b'
const ORANGE = '#ff9a3d'
const YELLOW = '#ffd23d'
const GREEN = '#3fc779'
const BLUE = '#3f9bf5'
const VIOLET = '#8c6cf0'

const times = <T,>(count: number, draw: (index: number) => T) => Array.from({ length: count }, (_, index) => draw(index))

function Rays({ x, y, fill, count = 18 }: { x: number; y: number; fill: string; count?: number }) {
  const slice = (Math.PI * 2) / count
  const at = (angle: number) => `${x + Math.cos(angle) * 2200} ${y + Math.sin(angle) * 2200}`
  return (
    <path
      fill={fill}
      d={times(count, (index) => `M${x} ${y}L${at(index * slice)}L${at((index + 0.5) * slice)}Z`).join('')}
    />
  )
}

/** The friendly computer that sees everything. */
function Computer({ x, y, size, look }: { x: number; y: number; size: number; look: Look }) {
  const { iris, gaze, mouth } = look
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 200})`}>
      <rect x="-34" y="78" width="68" height="40" fill={INK} />
      <rect x="-70" y="108" width="140" height="20" rx="10" fill={INK} />
      <rect x="-112" y="-92" width="224" height="180" rx="44" fill={INK} />
      <rect x="-94" y="-74" width="188" height="144" rx="30" fill={WHITE} />
      <g className="poster-eye">
        <circle cy="-16" r="42" fill={iris} />
        <g className="poster-gaze" style={{ '--aside': `${gaze === 0 ? 16 : gaze * -1.7}px` } as CSSProperties}>
          <circle cx={gaze} cy="-16" r="19" fill={INK} />
          <circle cx={gaze + 9} cy="-25" r="7" fill={WHITE} />
        </g>
      </g>
      <path d={mouth} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
    </g>
  )
}

function Citizen({ x, y, size, suit }: { x: number; y: number; size: number; suit: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 100})`}>
      <path d="M-44 120V52Q-44 12 0 12T44 52V120Z" fill={suit} />
      <circle cy="-16" r="28" fill={INK} />
    </g>
  )
}

function Cog({ x, y, r, fill, hole }: { x: number; y: number; r: number; fill: string; hole: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {times(12, (tooth) => (
        <rect key={tooth} x={-r * 0.13} y={-r * 1.2} width={r * 0.26} height={r * 0.5} rx={r * 0.05} fill={fill} transform={`rotate(${tooth * 30})`} />
      ))}
      <circle r={r} fill={fill} />
      <circle r={r * 0.62} fill={hole} />
      <circle r={r * 0.3} fill={fill} />
    </g>
  )
}

const Field = ({ fill }: { fill: string }) => <rect width="1600" height="900" fill={fill} />

/** What sets one scene apart from another in the same mood. */
interface Look {
  field: string
  glow: string
  iris: string
  gaze: number
  mouth: string
  prop: ReactNode
}

/** The places a poster can show. Any other is shown as a street. */
type Drawn = Extract<Mood, 'STREET' | 'INTERIOR' | 'INDUSTRIAL' | 'CLINICAL' | 'OPEN_ROAD' | 'SKYLINE'>

const FIELDS: Record<Drawn, readonly [Pick<Look, 'field' | 'glow'>, ...Pick<Look, 'field' | 'glow'>[]]> = {
  STREET: [{ field: ORANGE, glow: '#ffb066' }, { field: '#8fd0ff', glow: '#b5e0ff' }, { field: '#b9a4ff', glow: '#cdbdff' }],
  INTERIOR: [{ field: '#ff8272', glow: '#ff9a8b' }, { field: '#6fc3ff', glow: '#8fd0ff' }, { field: '#6fdc9c', glow: '#93e8b5' }],
  INDUSTRIAL: [{ field: '#ffc21f', glow: '#ffd566' }, { field: '#ff9a8b', glow: '#ffb4a8' }, { field: '#8fd0ff', glow: '#b5e0ff' }],
  CLINICAL: [{ field: '#6fdc9c', glow: '#93e8b5' }, { field: '#c9b8ff', glow: '#ddd1ff' }, { field: '#ffb066', glow: '#ffc68f' }],
  OPEN_ROAD: [{ field: '#7cc8ff', glow: '#5cb6fb' }, { field: '#ffc21f', glow: '#ffae3d' }, { field: '#ff9a8b', glow: '#ff8272' }],
  SKYLINE: [{ field: '#b9a4ff', glow: '#c9b8ff' }, { field: '#ffc21f', glow: '#ffd04f' }, { field: '#ff9a8b', glow: '#ffaea2' }],
}
const GAZES = [0, -18, 18] as const
const MOUTHS = ['M-46 38Q0 66 46 38', 'M-34 50H34', 'M-46 44Q-10 62 46 30', 'M-14 46a14 11 0 1 0 28 0a14 11 0 1 0 -28 0'] as const

function Balloons() {
  return (
    <g>
      {[{ x: 760, y: 190, fill: RED }, { x: 850, y: 130, fill: BLUE }, { x: 925, y: 215, fill: GREEN }].map(({ x, y, fill }) => (
        <g key={x}>
          <path d={`M${x} ${y + 60}L845 420`} stroke={INK} strokeWidth="6" />
          <ellipse cx={x} cy={y} rx="50" ry="62" fill={fill} />
          <ellipse cx={x - 16} cy={y - 22} rx="10" ry="16" fill={WHITE} />
        </g>
      ))}
    </g>
  )
}

function Camera() {
  return (
    <g>
      <path d="M850 0V120" stroke={INK} strokeWidth="24" />
      <g transform="translate(850 170) rotate(16)">
        <rect x="-110" y="-56" width="200" height="112" rx="30" fill={WHITE} stroke={INK} strokeWidth="14" />
        <circle cx="-62" r="36" fill={INK} />
        <circle cx="-62" r="15" fill={RED} />
        <circle cx="52" cy="-22" r="10" fill={RED} />
      </g>
    </g>
  )
}

function Loudspeaker() {
  return (
    <g transform="translate(850 190)">
      <path d="M60-30L-70-86V86L60 30Z" fill={YELLOW} stroke={INK} strokeWidth="14" strokeLinejoin="round" />
      <rect x="54" y="-36" width="64" height="72" rx="18" fill={RED} stroke={INK} strokeWidth="14" />
      <path d="M-104-50q-30 50 0 100M-138-76q-46 76 0 152" fill="none" stroke={INK} strokeWidth="14" strokeLinecap="round" />
    </g>
  )
}

function Bunting() {
  return (
    <g>
      <path d="M560 40Q1080 210 1600 40" fill="none" stroke={INK} strokeWidth="9" />
      {[RED, WHITE, BLUE, YELLOW, RED, GREEN, WHITE, VIOLET].map((fill, index) => {
        const t = (index + 0.6) / 8
        const y = 40 + 340 * t * (1 - t)
        return <path key={index} d={`M${560 + 1040 * t - 34} ${y - 4}h68l-34 74Z`} fill={fill} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      })}
    </g>
  )
}

const PROPS = [<Balloons key="balloons" />, <Camera key="camera" />, <Loudspeaker key="loudspeaker" />, <Bunting key="bunting" />] as const

const lookOf = (mood: Drawn, seed: string): Look => ({
  ...pick(FIELDS[mood], `${seed} field`),
  iris: pick([RED, BLUE, GREEN, ORANGE, VIOLET], `${seed} iris`),
  gaze: pick(GAZES, `${seed} gaze`),
  mouth: pick(MOUTHS, `${seed} mouth`),
  prop: pick(PROPS, `${seed} prop`),
})

const POSTERS: Record<Drawn, (look: Look) => ReactNode> = {
  STREET: (look) => (
    <>
      <Field fill={look.field} />
      <circle cx="1240" cy="380" r="330" fill={look.glow} />
      {look.prop}
      <path d="M720 900V560Q720 340 940 340H1600" fill="none" stroke={WHITE} strokeWidth="150" />
      <path d="M720 900V560Q720 340 940 340H1600" fill="none" stroke={RED} strokeWidth="26" />
      <path d="M1030 900V700Q1030 600 1130 600H1600" fill="none" stroke={INK} strokeWidth="130" />
      <path d="M1030 900V700Q1030 600 1130 600H1600" fill="none" stroke={BLUE} strokeWidth="96" />
      {times(4, (index) => (
        <circle key={index} cx={1190 + index * 120} cy="600" r="30" fill={WHITE} />
      ))}
      <Computer x={1240} y={170} size={210} look={look} />
      <Rect x={0} y={800} w={1600} h={100} fill={INK} />
      <Citizen x={830} y={690} size={130} suit={RED} />
      <Citizen x={930} y={690} size={130} suit={YELLOW} />
      <Citizen x={1400} y={690} size={130} suit={GREEN} />
    </>
  ),
  INTERIOR: (look) => (
    <>
      <Field fill={look.field} />
      <Rays x={1130} y={270} fill={look.glow} />
      {look.prop}
      <circle cx="1130" cy="270" r="240" fill={YELLOW} />
      <Computer x={1130} y={270} size={330} look={look} />
      <Rect x={0} y={770} w={1600} h={130} fill={INK} />
      {times(9, (index) => (
        <Citizen key={index} x={90 + index * 180} y={720} size={150} suit={[RED, ORANGE, RED, YELLOW, RED][index % 5] ?? RED} />
      ))}
    </>
  ),
  INDUSTRIAL: (look) => (
    <>
      <Field fill={look.field} />
      {look.prop}
      <Cog x={1290} y={300} r={250} fill={INK} hole={look.field} />
      <Cog x={960} y={560} r={150} fill={RED} hole={look.field} />
      <Cog x={1480} y={690} r={170} fill={WHITE} hole={look.field} />
      <path d="M900 900V790" fill="none" stroke={INK} strokeWidth="96" />
      <path d="M900 900V790" fill="none" stroke={GREEN} strokeWidth="64" />
      <rect x="840" y="750" width="120" height="44" rx="14" fill={INK} />
      <Computer x={1290} y={300} size={150} look={look} />
      <Rect x={0} y={860} w={1600} h={40} fill={INK} />
    </>
  ),
  CLINICAL: (look) => (
    <>
      <Field fill={look.field} />
      <circle cx="1220" cy="360" r="340" fill={look.glow} />
      {look.prop}
      <path d="M1130 150h180v120h120v180h-120v120h-180V450h-120V270h120Z" fill={WHITE} />
      <Computer x={1220} y={362} size={190} look={look} />
      {[
        { x: 760, fill: RED },
        { x: 880, fill: YELLOW },
        { x: 1480, fill: VIOLET },
      ].map(({ x, fill }) => (
        <g key={x}>
          <path d={`M${x - 42} 480V770a42 42 0 0 0 84 0V480Z`} fill={WHITE} />
          <path d={`M${x - 42} 610V770a42 42 0 0 0 84 0V610Z`} fill={fill} />
          <rect x={x - 56} y="462" width="112" height="28" rx="14" fill={INK} />
          <circle cx={x - 10} cy="690" r="10" fill={WHITE} />
          <circle cx={x + 14} cy="740" r="7" fill={WHITE} />
        </g>
      ))}
      <Rect x={0} y={830} w={1600} h={70} fill={INK} />
      <g transform="translate(330 800) rotate(-14)">
        <rect x="-150" y="-50" width="300" height="100" rx="50" fill={WHITE} />
        <path d="M0-50h100a50 50 0 0 1 0 100H0Z" fill={RED} />
      </g>
    </>
  ),
  OPEN_ROAD: (look) => (
    <>
      <Field fill={look.field} />
      {[
        { r: 620, fill: look.glow },
        { r: 480, fill: BLUE },
        { r: 340, fill: '#2670d8' },
        { r: 210, fill: INK },
      ].map(({ r, fill }) => (
        <path key={r} d={`M${1150 - r} 900V360a${r} ${r} 0 0 1 ${2 * r} 0V900Z`} fill={fill} />
      ))}
      {look.prop}
      <path d="M1110 360L640 900H880L1140 360ZM1190 360L1660 900H1420L1160 360Z" fill={WHITE} />
      <rect x="1010" y="190" width="280" height="250" rx="70" fill={RED} />
      <rect x="1046" y="228" width="208" height="98" rx="34" fill={WHITE} />
      <circle cx="1150" cy="277" r="34" fill={look.iris} />
      <circle cx={1150 + look.gaze * 0.7} cy="277" r="15" fill={INK} />
      <circle cx="1066" cy="388" r="19" fill={YELLOW} />
      <circle cx="1234" cy="388" r="19" fill={YELLOW} />
    </>
  ),
  SKYLINE: (look) => (
    <>
      <Field fill={look.field} />
      <Rays x={1188} y={230} fill={look.glow} />
      {look.prop}
      <path d="M640 900a540 540 0 0 1 1080 0Z" fill={WHITE} />
      <path d="M680 900a500 500 0 0 1 1000 0Z" fill="#8fd0ff" />
      {[
        { x: 760, h: 170, fill: RED },
        { x: 870, h: 270, fill: ORANGE },
        { x: 980, h: 210, fill: YELLOW },
        { x: 1300, h: 230, fill: GREEN },
        { x: 1410, h: 300, fill: BLUE },
        { x: 1520, h: 180, fill: VIOLET },
      ].map(({ x, h, fill }) => (
        <g key={x}>
          <rect x={x} y={860 - h} width="96" height={h + 40} rx="26" fill={fill} />
          {times(Math.floor(h / 60), (row) => (
            <rect key={row} x={x + 22} y={892 - h + row * 56} width="52" height="18" rx="9" fill={WHITE} />
          ))}
        </g>
      ))}
      <rect x="1118" y="330" width="140" height="570" fill={INK} />
      <Computer x={1188} y={230} size={270} look={look} />
      <Rect x={0} y={866} w={1600} h={34} fill={INK} />
    </>
  ),
}

function Rect({ x, y, w, h, fill }: { x: number; y: number; w: number; h: number; fill: string }) {
  return <rect x={x} y={y} width={w} height={h} fill={fill} />
}

/** Cheerful public information from a computer that means well. */
const isDrawn = (mood: Mood): mood is Drawn => mood in POSTERS

export function Poster({ mood: asked, seed, className }: { mood: Mood; seed: string; className?: string }) {
  const mood = isDrawn(asked) ? asked : 'STREET'
  return (
    <svg aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMin slice" className={className}>
      {POSTERS[mood](lookOf(mood, seed))}
    </svg>
  )
}
