import type { BattleMap, Piece } from '@/api/contract'
import { centreOf, covers, metresBetween, SQUARE, type Spot } from './geometry'
import { modelOf } from './models'

/** What lies between two people. It never says what that is worth in the rules. */
export interface Sight { metres: number; blockedBy: Piece | null; behind: Piece | null; height: 'above' | 'below' | null }

const STEPS_PER_METRE = 8

const isSeenThrough = ({ thing }: Piece) => thing === 'WINDOW' || thing === 'FENCE' || thing === 'GATE'

/** Takes the place of the wall it is set in. */
const isOpening = (piece: Piece) => piece.kind === 'DOOR' || isSeenThrough(piece)

const blocks = (piece: Piece) => !isSeenThrough(piece)
  && ((piece.kind === 'WALL' && piece.state !== 'BROKEN') || (piece.kind === 'DOOR' && (piece.state === null || piece.state === 'LOCKED')))

const shields = (piece: Piece) => {
  if (piece.state === 'ABSENT') return false
  if (piece.kind === 'VEHICLE') return true
  return piece.state !== 'BROKEN' && (piece.kind === 'COVER' || (piece.kind === 'WALL' && isSeenThrough(piece)))
}

const isOnALine = (at: number) => Math.abs(at - Math.round(at)) < 1e-6

/** A corner belongs to no square, so that sight is the same from both ends. */
const squaresBetween = (from: Spot, to: Spot): Spot[] => {
  const [start, end] = [centreOf(from), centreOf(to)]
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * STEPS_PER_METRE))
  return Array.from({ length: steps + 1 }, (_, index) => ({
    x: (start.x + ((end.x - start.x) * index) / steps) / SQUARE,
    y: (start.y + ((end.y - start.y) * index) / steps) / SQUARE,
  })).filter(({ x, y }) => !(isOnALine(x) && isOnALine(y))).map(({ x, y }) => ({ x: Math.floor(x), y: Math.floor(y) }))
}

const isHigh = (map: BattleMap, spot: Spot) => map.rooms.some((room) => room.raised && covers(room, spot))

export const sightBetween = (map: BattleMap, from: Spot, to: Spot): Sight => {
  const inTheWay = squaresBetween(from, to).flatMap((square) => {
    const here = map.pieces.filter((piece) => covers(piece, square))
    return here.some(isOpening) ? here.filter((piece) => piece.kind !== 'WALL' || isOpening(piece)) : here
  }).filter((piece) => !covers(piece, from) && !covers(piece, to))
  const [high, theyAreHigh] = [isHigh(map, from), isHigh(map, to)]
  return {
    metres: metresBetween(from, to),
    blockedBy: inTheWay.find(blocks) ?? null,
    behind: inTheWay.findLast(shields) ?? null,
    height: high === theyAreHigh ? null : high ? 'above' : 'below',
  }
}

const nameOf = (piece: Piece) => modelOf(piece).name.toLowerCase()

export const describeSight = ({ metres, blockedBy, behind, height }: Sight) => [
  `${metres} m`,
  blockedBy ? `out of sight, ${nameOf(blockedBy)} between them` : behind ? `behind cover: ${nameOf(behind)}` : 'in the open',
  !blockedBy && height === 'above' && 'lower down',
  !blockedBy && height === 'below' && 'higher up',
].filter(Boolean).join(', ')
