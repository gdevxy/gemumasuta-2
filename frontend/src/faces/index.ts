import type { GameKey } from '@/api/contract'
import { DEFAULT_GAME } from './default'
import type { Face, FaceOfGame } from './face'
import { WAITING } from './waiting'

const found = import.meta.glob<Face>('./*/face.ts', { eager: true, import: 'face' })

/** The name of a folder is the key of its game. */
const keyOf = (path: string): GameKey => path.split('/')[1] ?? ''

export const FACES: readonly FaceOfGame[] = [...Object.entries(found).map(([path, face]) => ({ ...face, key: keyOf(path) })), ...Object.entries(WAITING).map(([key, face]) => ({ ...face, key }))]
  .sort((one, other) => one.order - other.order)

export const GAMES: readonly GameKey[] = FACES.map(({ key }) => key)

const faceIn = (game: GameKey | undefined) => FACES.find(({ key }) => key === game)

const usual = faceIn(DEFAULT_GAME)
if (!usual) throw new Error(`There is no face for ${DEFAULT_GAME}`)

export const hasFace = (game: GameKey) => faceIn(game) !== undefined

/** Never fails, because the backend may know a game before this page does. */
export const faceOf = (game?: GameKey): FaceOfGame => faceIn(game) ?? usual

export type { Face, FaceOfGame, SleeveColours } from './face'
