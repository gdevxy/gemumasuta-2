import type { Piece, PieceState, Thing } from '@/api/contract'

export interface Change { label: string; state: PieceState | null }

const EXPLOSIVE: Thing[] = ['BARREL', 'TANK', 'CAR', 'VAN', 'TRUCK', 'AIRCRAFT']
const FIREPROOF: Thing[] = ['PILLAR', 'BARRIER', 'RUBBLE']
const LARGEST_HOLE = 4

export const explodes = ({ kind, thing }: Piece) => kind === 'VEHICLE' || (thing !== null && EXPLOSIVE.includes(thing))

const AS_BEFORE: Change = { label: 'As it was', state: null }

const ofStanding = (piece: Piece): Change[] => [
  ...(piece.thing !== null && FIREPROOF.includes(piece.thing) ? [] : [{ label: 'Set on fire', state: 'BURNING' } as const]),
  { label: explodes(piece) ? 'Blow it up' : 'Destroy it', state: 'BROKEN' },
]

const ofWall = ({ thing, w, h }: Piece): Change[] => {
  if (thing === 'WINDOW') return [{ label: 'Smash it', state: 'BROKEN' }]
  if (thing === 'FENCE') return [{ label: 'Tear it down', state: 'BROKEN' }]
  return w * h <= LARGEST_HOLE ? [{ label: 'Blow a hole in it', state: 'BROKEN' }] : []
}

const possible = (piece: Piece): Change[] => {
  switch (piece.kind) {
    case 'DOOR': return [
      { label: 'Open it', state: 'OPEN' }, { label: piece.state === 'LOCKED' ? 'Unlock it' : 'Close it', state: null },
      { label: 'Lock it', state: 'LOCKED' }, { label: 'Break it down', state: 'BROKEN' },
    ]
    case 'LIGHT': return piece.thing === 'FIRE'
      ? [{ label: 'Light it', state: null }, { label: 'Put it out', state: 'OFF' }]
      : [{ label: 'Switch it on', state: null }, { label: 'Switch it off', state: 'OFF' }, { label: 'Shoot it out', state: 'BROKEN' }]
    case 'WALL': return [...ofWall(piece), ...(piece.state ? [AS_BEFORE] : [])]
    case 'WATER': return []
    default: return piece.state === 'ABSENT'
      ? [{ label: 'It arrives', state: null }]
      : [...ofStanding(piece), ...(piece.state === 'BURNING' ? [{ label: 'Put it out', state: null }] : piece.state ? [AS_BEFORE] : [])]
  }
}

/** What can happen to a piece now. What it already is, is left out. */
export const changesOf = (piece: Piece): Change[] => possible(piece).filter(({ state }) => state !== piece.state)

/** How a piece can be when the fight begins. */
export const beginningsOf = ({ kind, thing }: Piece): Change[] => {
  if (kind === 'DOOR') return [{ label: 'Closed', state: null }, { label: 'Open', state: 'OPEN' }, { label: 'Locked', state: 'LOCKED' }, { label: 'Broken', state: 'BROKEN' }]
  if (kind === 'LIGHT') return [{ label: thing === 'FIRE' ? 'Burning' : 'On', state: null }, { label: thing === 'FIRE' ? 'Out' : 'Off', state: 'OFF' }]
  if (kind === 'COVER' || kind === 'VEHICLE') return [{ label: 'There from the start', state: null }, { label: 'Arrives later', state: 'ABSENT' }, { label: 'On fire', state: 'BURNING' }, { label: 'Destroyed', state: 'BROKEN' }]
  return []
}

export const conditionOf = ({ kind, thing, state }: Piece): string => {
  if (kind === 'DOOR') return { OPEN: 'open', LOCKED: 'locked', BROKEN: 'broken' }[state as string] ?? 'closed'
  if (kind === 'LIGHT') return { OFF: thing === 'FIRE' ? 'out' : 'off', BROKEN: 'shot out' }[state as string] ?? (thing === 'FIRE' ? 'burning' : 'on')
  return { BROKEN: 'destroyed', BURNING: 'on fire', ABSENT: 'not here yet' }[state as string] ?? ''
}
