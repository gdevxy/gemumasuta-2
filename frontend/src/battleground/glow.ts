import type { Piece } from '@/api/contract'

const NEONS = ['#ff3d8b', '#35d6ff', '#a56bff'] as const
const CRYSTALS = ['#58d7ff', '#b07bff', '#6dffb8'] as const

export const isLit = ({ kind, state }: Piece) => (kind === 'LIGHT' ? state === null : state === 'BURNING')

/** Neon and crystals come in three colours each. */
export const colorOf = ({ thing, variant, x, y }: Piece) => (thing === 'CRYSTAL' ? CRYSTALS : NEONS)[(variant ?? x + y) % 3] ?? NEONS[0]

export const tintOf = (piece: Piece) => [1, 3, 5].map((at) => parseInt(colorOf(piece).slice(at, at + 2), 16) / 255) as [number, number, number]
