import type { Person } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { classes } from './classes'
import { pick } from './hash'
import { initials } from './initials'
import { useWorld } from './worlds'

type Sitter = Pick<Person, 'name'> & Partial<Pick<Person, 'portraitId' | 'group'>>

interface NightLight {
  ground: string
  letters: string
  glow: string
}

const NIGHT_LIGHTS: readonly [NightLight, ...NightLight[]] = [
  { ground: 'linear-gradient(200deg, #9b5a4a, #2a1a1a 62%, #0b1716)', letters: '#ffb9a6', glow: '#ff5a3c' },
  { ground: 'linear-gradient(200deg, #2e7a78, #123233 62%, #0b1716)', letters: '#b9f2e2', glow: '#94efd0' },
  { ground: 'linear-gradient(200deg, #8a7a52, #2c2a1e 62%, #0b1716)', letters: '#f6dfa6', glow: '#ffb36b' },
  { ground: 'linear-gradient(200deg, #55707a, #1c2b31 62%, #0b1716)', letters: '#d5e8ec', glow: '#ff5a3c' },
]

const CLEARANCES: Record<string, { band: string; onBand: string }> = {
  R: { band: '#e0293e', onBand: '#fffefa' },
  O: { band: '#ff9a3d', onBand: '#1b1240' },
  Y: { band: '#ffd23d', onBand: '#1b1240' },
  G: { band: '#3fc779', onBand: '#1b1240' },
  B: { band: '#3f9bf5', onBand: '#1b1240' },
  I: { band: '#4a35a8', onBand: '#fffefa' },
  V: { band: '#8c6cf0', onBand: '#1b1240' },
  U: { band: '#ffffff', onBand: '#1b1240' },
}
const NO_CLEARANCE = { band: '#362a69', onBand: '#fffefa' }

const clearanceOf = (name: string) => CLEARANCES[/-([ROYGBIVU])(?:-|$)/.exec(name)?.[1] ?? ''] ?? NO_CLEARANCE

/** Fills its box with the portrait, or with a card set in type when there is none. `whole` shows a portrait of any shape uncut. */
export function Portrait({ person, whole = false, className }: { person: Sitter; whole?: boolean; className?: string }) {
  const Card = CARDS[useWorld().portraits]
  return (
    <span className={classes('@container-[size] relative block overflow-hidden rounded-[min(var(--round-panel),12%)]', className)} aria-hidden="true">
      {person.portraitId && whole ? (
        <span className="absolute inset-0 block bg-black">
          <img src={pictureUrl(person.portraitId)} alt="" className="absolute inset-0 size-full scale-150 object-cover blur-2xl brightness-60" />
          <img src={pictureUrl(person.portraitId)} alt="" className="relative size-full object-contain" />
        </span>
      ) : person.portraitId ? (
        <img src={pictureUrl(person.portraitId)} alt="" className="size-full object-cover object-[50%_20%]" />
      ) : (
        <Card name={person.name} />
      )}
    </span>
  )
}

function NightCard({ name }: { name: string }) {
  const { ground, letters, glow } = pick(NIGHT_LIGHTS, name)
  const signs = initials(name)
  return (
    <span className="absolute inset-0 block" style={{ background: ground }}>
      <span className="absolute top-0 right-[14%] h-[46%] w-[9%] opacity-45 blur-[2cqw]" style={{ background: glow }} />
      <span className="absolute top-0 left-[10%] h-[30%] w-[6%] opacity-30 blur-[2cqw]" style={{ background: letters }} />
      <span
        className={`absolute inset-x-0 text-center font-display ${signs.length > 2 ? 'top-[18%] text-[min(54cqw,74cqh)]/[.86]' : 'top-[12%] text-[min(78cqw,74cqh)]/[.86]'}`}
        style={{ color: letters }}
      >
        {signs}
      </span>
    </span>
  )
}

function Badge({ name }: { name: string }) {
  const { band, onBand } = clearanceOf(name)
  const signs = initials(name)
  return (
    <span className="absolute inset-0 block bg-[#fffefa]">
      <span className="absolute inset-[4%] block overflow-hidden rounded-[inherit]" style={{ background: band, color: onBand }}>
        <span className="absolute top-[5%] left-1/2 h-[4%] w-[26%] -translate-x-1/2 rounded-full bg-current opacity-80" />
        <span className="absolute inset-x-[-30%] top-[38%] aspect-square rounded-full bg-current opacity-12" />
        <span className={`absolute inset-x-0 text-center font-display ${signs.length > 2 ? 'top-[22%] text-[min(38cqw,60cqh)]/[1]' : 'top-[16%] text-[min(52cqw,60cqh)]/[1]'}`}>{signs}</span>
    </span>
    </span>
  )
}

const TINCTURES: readonly [Tincture, ...Tincture[]] = [
  { field: '#8f2f2a', charge: '#e7c46f' }, { field: '#28496b', charge: '#dfe6ea' }, { field: '#2f5a41', charge: '#ecd79a' },
  { field: '#4c2f57', charge: '#e4c882' }, { field: '#a8731f', charge: '#2b1a12' }, { field: '#3b3a3f', charge: '#d9a441' },
]
interface Tincture { field: string; charge: string }

/** The ways a shield can be divided, on a square of 100. */
const DIVISIONS: readonly [string, ...string[]] = [
  'M50 0H100V100H50Z', 'M0 0L100 100H0Z', 'M0 72L50 34L100 72V100L50 62L0 100Z', 'M0 0H100V34H0Z', 'M36 0H64V100H36Z', 'M0 0H50V50H0ZM50 50H100V100H50Z',
]

function Crest({ name }: { name: string }) {
  const { field, charge } = pick(TINCTURES, name)
  const signs = initials(name)
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" style={{ background: field }}>
      <path d={pick(DIVISIONS, `${name}.`)} fill={charge} opacity=".2" />
      <path d="M0 0H100V100H0Z" fill="url(#crest-light)" />
      <defs>
        <radialGradient id="crest-light" cx=".3" cy=".15" r="1.1">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".42" />
        </radialGradient>
      </defs>
      <text x="50" y="52" textAnchor="middle" dominantBaseline="central" fill={charge} className="font-display" fontSize={signs.length > 2 ? 28 : signs.length > 1 ? 40 : 54}>{signs}</text>
    </svg>
  )
}

const CARDS = { neon: NightCard, badge: Badge, crest: Crest }
