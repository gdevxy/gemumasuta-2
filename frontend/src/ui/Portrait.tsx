import type { Person } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { classes } from './classes'
import { useGameFace } from './GameFace'
import { pick } from './hash'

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

function initials(name: string) {
  const words = name.split(/[\s-]+/).filter((word) => /^\p{L}/u.test(word) && !/^(the|dr\.?)$/iu.test(word))
  const [first = '?', second] = words
  return (second ? first.slice(0, 1) + second.slice(0, 1) : first.slice(0, 2)).toUpperCase()
}

/** Fills its box with the painted portrait, or with a card set in type when nobody has painted one. */
export function Portrait({ person, className }: { person: Sitter; className?: string }) {
  const game = useGameFace()
  return (
    <span className={classes('@container-[size] relative block overflow-hidden rounded-[min(var(--round-panel),12%)]', className)} aria-hidden="true">
      {person.portraitId ? (
        <img src={pictureUrl(person.portraitId)} alt="" className="size-full object-cover object-[50%_20%]" />
      ) : game === 'paranoia-perfect' ? (
        <Badge name={person.name} />
      ) : (
        <NightCard name={person.name} />
      )}
    </span>
  )
}

function NightCard({ name }: { name: string }) {
  const { ground, letters, glow } = pick(NIGHT_LIGHTS, name)
  return (
    <span className="absolute inset-0 block" style={{ background: ground }}>
      <span className="absolute top-0 right-[14%] h-[46%] w-[9%] opacity-45 blur-[2cqw]" style={{ background: glow }} />
      <span className="absolute top-0 left-[10%] h-[30%] w-[6%] opacity-30 blur-[2cqw]" style={{ background: letters }} />
      <span
        className="absolute inset-x-0 top-[12%] text-center font-display text-[min(78cqw,74cqh)]/[.86]"
        style={{ color: letters }}
      >
        {initials(name)}
      </span>
    </span>
  )
}

function Badge({ name }: { name: string }) {
  const { band, onBand } = clearanceOf(name)
  return (
    <span className="absolute inset-0 block bg-[#fffefa]">
      <span className="absolute inset-[4%] block overflow-hidden rounded-[inherit]" style={{ background: band, color: onBand }}>
        <span className="absolute top-[5%] left-1/2 h-[4%] w-[26%] -translate-x-1/2 rounded-full bg-current opacity-80" />
        <span className="absolute inset-x-[-30%] top-[38%] aspect-square rounded-full bg-current opacity-12" />
        <span className="absolute inset-x-0 top-[16%] text-center font-display text-[min(52cqw,60cqh)]/[1]">{initials(name)}</span>
    </span>
    </span>
  )
}
