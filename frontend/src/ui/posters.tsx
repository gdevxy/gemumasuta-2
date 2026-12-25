import type { ReactNode } from 'react'
import type { Mood } from '@/api/contract'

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
function Computer({ x, y, size, iris = RED }: { x: number; y: number; size: number; iris?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 200})`}>
      <rect x="-34" y="78" width="68" height="40" fill={INK} />
      <rect x="-70" y="108" width="140" height="20" rx="10" fill={INK} />
      <rect x="-112" y="-92" width="224" height="180" rx="44" fill={INK} />
      <rect x="-94" y="-74" width="188" height="144" rx="30" fill={WHITE} />
      <circle cy="-16" r="42" fill={iris} />
      <circle cy="-16" r="19" fill={INK} />
      <circle cx="13" cy="-31" r="9" fill={WHITE} />
      <path d="M-46 38Q0 66 46 38" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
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

const POSTERS: Record<Mood, ReactNode> = {
  STREET: (
    <>
      <Field fill={ORANGE} />
      <circle cx="1240" cy="380" r="330" fill="#ffb066" />
      <path d="M720 900V560Q720 340 940 340H1600" fill="none" stroke={WHITE} strokeWidth="150" />
      <path d="M720 900V560Q720 340 940 340H1600" fill="none" stroke={RED} strokeWidth="26" />
      <path d="M1030 900V700Q1030 600 1130 600H1600" fill="none" stroke={INK} strokeWidth="130" />
      <path d="M1030 900V700Q1030 600 1130 600H1600" fill="none" stroke={BLUE} strokeWidth="96" />
      {times(4, (index) => (
        <circle key={index} cx={1190 + index * 120} cy="600" r="30" fill={WHITE} />
      ))}
      <Computer x={1240} y={170} size={210} />
      <Rect x={0} y={800} w={1600} h={100} fill={INK} />
      <Citizen x={830} y={690} size={130} suit={RED} />
      <Citizen x={930} y={690} size={130} suit={YELLOW} />
      <Citizen x={1400} y={690} size={130} suit={GREEN} />
    </>
  ),
  INTERIOR: (
    <>
      <Field fill="#ff8272" />
      <Rays x={1130} y={330} fill="#ff9a8b" />
      <circle cx="1130" cy="330" r="270" fill={YELLOW} />
      <Computer x={1130} y={320} size={370} iris={BLUE} />
      <Rect x={0} y={770} w={1600} h={130} fill={INK} />
      {times(9, (index) => (
        <Citizen key={index} x={90 + index * 180} y={720} size={150} suit={[RED, ORANGE, RED, YELLOW, RED][index % 5] ?? RED} />
      ))}
    </>
  ),
  INDUSTRIAL: (
    <>
      <Field fill="#ffc21f" />
      <Cog x={1290} y={300} r={250} fill={INK} hole="#ffc21f" />
      <Cog x={960} y={560} r={150} fill={RED} hole="#ffc21f" />
      <Cog x={1480} y={690} r={170} fill={WHITE} hole="#ffc21f" />
      <path d="M0 780H620Q700 780 700 700V640" fill="none" stroke={INK} strokeWidth="96" />
      <path d="M0 780H620Q700 780 700 700V640" fill="none" stroke={GREEN} strokeWidth="64" />
      <rect x="640" y="600" width="120" height="44" rx="14" fill={INK} />
      <rect x="250" y="724" width="44" height="112" rx="14" fill={INK} />
      <Computer x={1290} y={300} size={150} iris={ORANGE} />
      <Rect x={0} y={860} w={1600} h={40} fill={INK} />
    </>
  ),
  CLINICAL: (
    <>
      <Field fill="#6fdc9c" />
      <circle cx="1220" cy="360" r="340" fill="#93e8b5" />
      <path d="M1130 150h180v120h120v180h-120v120h-180V450h-120V270h120Z" fill={WHITE} />
      <Computer x={1220} y={362} size={190} iris={GREEN} />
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
  OPEN_ROAD: (
    <>
      <Field fill="#7cc8ff" />
      {[
        { r: 620, fill: '#5cb6fb' },
        { r: 480, fill: BLUE },
        { r: 340, fill: '#2670d8' },
        { r: 210, fill: INK },
      ].map(({ r, fill }) => (
        <path key={r} d={`M${1150 - r} 900V${560}a${r} ${r} 0 0 1 ${2 * r} 0V900Z`} fill={fill} />
      ))}
      <path d="M1110 560L700 900H900L1140 560ZM1190 560L1600 900H1400L1160 560Z" fill={WHITE} />
      <rect x="1010" y="420" width="280" height="250" rx="70" fill={RED} />
      <rect x="1046" y="458" width="208" height="98" rx="34" fill={WHITE} />
      <circle cx="1150" cy="507" r="34" fill={YELLOW} />
      <circle cx="1150" cy="507" r="15" fill={INK} />
      <circle cx="1066" cy="618" r="19" fill={YELLOW} />
      <circle cx="1234" cy="618" r="19" fill={YELLOW} />
    </>
  ),
  SKYLINE: (
    <>
      <Field fill="#b9a4ff" />
      <Rays x={1180} y={620} fill="#c9b8ff" />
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
      <rect x="1090" y="520" width="196" height="380" rx="40" fill={INK} />
      <Computer x={1188} y={570} size={290} />
      <Rect x={0} y={866} w={1600} h={34} fill={INK} />
    </>
  ),
}

function Rect({ x, y, w, h, fill }: { x: number; y: number; w: number; h: number; fill: string }) {
  return <rect x={x} y={y} width={w} height={h} fill={fill} />
}

/** Cheerful public information from a computer that means well. */
export function Poster({ mood, className }: { mood: Mood; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMid slice" className={className}>
      {POSTERS[mood]}
    </svg>
  )
}
