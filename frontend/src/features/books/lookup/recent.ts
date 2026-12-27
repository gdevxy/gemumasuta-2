import type { GameKey } from '@/api/contract'
import { LOOKED_UP, recall, remember } from '../remembered'

const MOST = 6
const keyOf = (game: GameKey) => `${LOOKED_UP}${game}`

export const recentIn = (game: GameKey) => recall<string[]>(keyOf(game), [])

const plain = (words: string) => words.toLocaleLowerCase()

/** The newest first, and each only once. */
export const withNewest = (recent: string[], words: string) => [words, ...recent.filter((other) => plain(other) !== plain(words))].slice(0, MOST)

export const rememberIn = (game: GameKey, words: string) => remember(keyOf(game), withNewest(recentIn(game), words))
