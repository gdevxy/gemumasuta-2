import type { GameKey, Mood } from '@/api/contract'
import { useGameFace } from './GameFace'

/** Everything the screens do differently from game to game, apart from the colours and letters in tokens.css. */
interface World {
  /** What people call the game. */
  name: string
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
  examples: string[]
}

const WORLDS: Record<GameKey, World> = {
  'shadowrun-6e': {
    name: 'Shadowrun',
    pictures: 'photos', maps: 'modern', portraits: 'neon',
    front: 'STREET', work: 'INDUSTRIAL', covers: ['SKYLINE', 'STREET', 'INTERIOR', 'INDUSTRIAL', 'OPEN_ROAD'],
    badlyHurt: 'badly hurt',
    examples: ['A truck of tuna leaves the docks at four, and there is no tuna', 'A wedding both families want stopped', 'Somebody is stealing one minute from every clock in Tacoma'],
  },
  'paranoia-perfect': {
    name: 'Paranoia',
    pictures: 'posters', maps: 'drawn', portraits: 'badge',
    front: 'INTERIOR', work: 'INTERIOR', covers: ['SKYLINE', 'STREET', 'INTERIOR', 'INDUSTRIAL', 'OPEN_ROAD'],
    badlyHurt: 'badly hurt',
    examples: ['A sector has been perfectly happy for 211 days', 'The team must return a balloon', 'Everyone has been promoted, including the furniture'],
  },
  'fifth-edition': {
    name: 'Fifth Edition',
    pictures: 'photos', maps: 'fantastic', portraits: 'crest',
    front: 'TAVERN', work: 'VILLAGE', covers: ['FOREST', 'VILLAGE', 'TAVERN', 'MOUNTAINS', 'DUNGEON'],
    badlyHurt: 'bloodied',
    examples: ['The mill turns at night, and nobody has brought it any grain', 'A dragon would like to hire a lawyer', 'The village buried the same man three times this winter'],
  },
  'draw-steel': {
    name: 'Draw Steel',
    pictures: 'photos', maps: 'fantastic', portraits: 'crest',
    front: 'HALL', work: 'MOUNTAINS', covers: ['MOUNTAINS', 'HALL', 'DUNGEON', 'FOREST', 'VILLAGE'],
    badlyHurt: 'winded',
    examples: ['Hold the bridge until the last cart is across', 'A warlord asks for shelter from something worse', 'The old empire left one fortress locked, from the outside'],
  },
}

export const GAMES = Object.keys(WORLDS) as GameKey[]

export const worldOf = (game: GameKey) => WORLDS[game]

export const useWorld = () => worldOf(useGameFace())
