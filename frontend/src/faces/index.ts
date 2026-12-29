import type { GameKey, Mood } from '@/api/contract'
import { DEFAULT_GAME } from './default'
import type { Face, FaceOfGame } from './face'

/** What the screens ask about faces. */
export const catalogueOf = (all: readonly FaceOfGame[]) => {
  const faces = all.toSorted((one, other) => one.order - other.order)
  const faceIn = (game: GameKey | undefined) => faces.find(({ key }) => key === game)
  const usual = faceIn(DEFAULT_GAME)
  if (!usual) throw new Error(`There is no face for ${DEFAULT_GAME}`)
  return {
    FACES: faces,
    GAMES: faces.map(({ key }) => key),
    hasFace: (game: GameKey) => faceIn(game) !== undefined,
    /** Never fails, because the backend may know a game before this page does. */
    faceOf: (game?: GameKey): FaceOfGame => faceIn(game) ?? usual,
  }
}

const found = import.meta.glob<Face>('./*/face.ts', { eager: true, import: 'face' })

/** The name of a folder is the key of its game. */
const keyOf = (path: string): GameKey => path.split('/')[1] ?? ''

export const { FACES, GAMES, hasFace, faceOf } = catalogueOf(Object.entries(found).map(([path, face]) => ({ ...face, key: keyOf(path) })))

/** Where something new begins. The face may be borrowed, or know a place that the game has given up. */
export function frontOf(game: GameKey, moods: readonly Mood[]): Mood {
  const { front } = faceOf(game)
  return moods.includes(front) ? front : (moods[0] ?? front)
}

export type { Face, FaceOfGame, SleeveColours } from './face'
export { columnsFor } from './boxes'
export type { BoxMark, DamageBox, DamageBoxesProps, Parts, PortraitCardProps, SceneTitleProps, Signature, VeilProps } from './signature'
