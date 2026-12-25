import type { Move } from '@/api/assistant'
import type { Id } from '@/api/contract'

/** Something the world might do. It became true when it has a fact. */
export interface WorldMove extends Move { key: string; factId: Id | null; saving: boolean }

export const toWorldMoves = (moves: Move[]): WorldMove[] =>
  moves.map((move) => ({ ...move, key: crypto.randomUUID(), factId: null, saving: false }))

export const changed = (key: string, change: Partial<WorldMove>) => (moves: WorldMove[]) =>
  moves.map((move) => (move.key === key ? { ...move, ...change } : move))

export const textsOfTrue = (moves: WorldMove[]) => moves.filter(({ factId }) => factId !== null).map(({ text }) => text)
