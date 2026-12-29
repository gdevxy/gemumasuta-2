import type { ComponentType } from 'react'
import type { DayTime, GameKey, Mood } from '@/api/contract'
import type { Signature } from './signature'

/** What each of them is for is up to the drawing. */
export type SleeveColours = readonly [string, string, string]

/** Everything the screens do differently from game to game, apart from what stands in the style sheets of its folder. */
export interface Face {
  /** What people call the game. */
  name: string
  /** Where it stands among the others, the lowest first. */
  order: number
  /** `posters` are drawn flat and loud, `photos` fill the page. */
  pictures: 'photos' | 'posters'
  /** `drawn` maps are flat, the others are painted as if somebody had built them. */
  maps: 'drawn' | 'modern' | 'fantastic'
  portraits: 'neon' | 'badge' | 'crest'
  /** What the game is known by, where people work on a new story, and what stories without a picture show. */
  front: Mood
  work: Mood
  covers: readonly [Mood, ...Mood[]]
  badlyHurt: string
  examples: readonly string[]
  /** The places whose medallion wears the letters of this game. No other game may claim them. */
  vignettes: readonly Mood[]
  /** What to search for, in English. */
  music: { style: string; story: readonly string[]; fight: readonly string[] }
  /** How the name of a file gives a book of this game away, in small letters without accents. `common` signs stand on books of other games too, so those are asked first. */
  book: { signs: RegExp; common?: boolean }
  /** Our own sign for the game, on a square of 48. It brings its ground with it, so that it can stand on any picture. */
  Emblem: ComponentType
  /** What music comes in, on a square of 64. */
  sleeve: { Art: ComponentType<{ colours: SleeveColours }>; calm: readonly [SleeveColours, ...SleeveColours[]]; fight: SleeveColours }
  /** The hours of scenes that name none, the dearest first. Without them every place has its own. */
  hours?: readonly [DayTime, ...DayTime[]]
  /** One line for games in which the game master calls the turns, about who usually goes first. */
  turnHelp?: string
  /** A sign the owner of the game asks to be shown beside it, exactly as they drew it. It leads to the credits. */
  ownersSign?: { picture: string; name: string }
  /** Parts of the screen that only this game has, in a folder `signature` of its own. Loaded when a story of the game is open. */
  signature?: () => Promise<{ signature: Signature }>
}

export interface FaceOfGame extends Face { key: GameKey }
