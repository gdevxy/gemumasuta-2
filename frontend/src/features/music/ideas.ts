import type { Atmosphere, GameKey, Mood, Track, Weather } from '@/api/contract'

export interface Setting { game: GameKey; /** Missing for a whole story. */ mood?: Mood; atmosphere?: Atmosphere | null; fight: boolean }
export interface Idea { words: string; during: Track['during'] }

interface Sound { style: string; story: string[]; fight: string[] }

const GAMES: Record<GameKey, Sound> = {
  'shadowrun-6e': { style: 'cyberpunk', story: ['cyberpunk ambient mix', 'dark synthwave instrumental'], fight: ['cyberpunk combat music', 'aggressive industrial instrumental'] },
  'paranoia-perfect': { style: 'retro futuristic', story: ['cheerful elevator music', '1950s retro futuristic music'], fight: ['frantic chase music', 'circus march instrumental'] },
  'fifth-edition': { style: 'medieval fantasy', story: ['medieval fantasy ambient music', 'fantasy roleplaying background music'], fight: ['fantasy battle music', 'fantasy boss fight music'] },
  'draw-steel': { style: 'epic fantasy', story: ['epic fantasy ambient music', 'heroic orchestral background music'], fight: ['epic orchestral battle music', 'war drums instrumental'] },
}

/** What kind of music suits a place, and what the place itself sounds like. */
const PLACES: Record<Mood, { music: string; sound: string; outside: boolean }> = {
  STREET: { music: 'city night music', sound: 'neon city', outside: true },
  INTERIOR: { music: 'lounge music', sound: 'quiet bar', outside: false },
  INDUSTRIAL: { music: 'industrial music', sound: 'factory hall', outside: false },
  CLINICAL: { music: 'laboratory music', sound: 'laboratory', outside: false },
  OPEN_ROAD: { music: 'night drive music', sound: 'highway', outside: true },
  SKYLINE: { music: 'skyline music', sound: 'rooftop city', outside: true },
  TAVERN: { music: 'tavern music', sound: 'busy tavern', outside: false },
  VILLAGE: { music: 'village music', sound: 'medieval village', outside: true },
  FOREST: { music: 'forest music', sound: 'forest', outside: true },
  MOUNTAINS: { music: 'mountain journey music', sound: 'mountain wind', outside: true },
  DUNGEON: { music: 'dungeon music', sound: 'dripping cave', outside: false },
  HALL: { music: 'royal court music', sound: 'great hall fireplace', outside: false },
}

const WEATHERS: Record<Weather, string> = { CLEAR: '', RAIN: 'rainy', SNOW: 'snowy', FOG: 'foggy' }

function feelingOf(atmosphere: Atmosphere | null | undefined) {
  if (!atmosphere) return ''
  return [atmosphere.weather && WEATHERS[atmosphere.weather], atmosphere.time === 'NIGHT' && 'night'].filter(Boolean).join(' ')
}

/** What to search for when nobody else has an idea. In English, because most of what there is has an English name. */
export function ideasFor({ game, mood, atmosphere, fight }: Setting): Idea[] {
  const { style, story, fight: fighting } = GAMES[game]
  const place = mood && PLACES[mood]
  const scene = place
    ? [`${style} ${place.music}`, `${[place.outside && feelingOf(atmosphere), place.sound, 'ambience'].filter(Boolean).join(' ')}`, story[0] ?? style]
    : story
  return [
    ...scene.map((words): Idea => ({ words, during: 'SCENE' })),
    ...(fight ? fighting : []).map((words): Idea => ({ words, during: 'FIGHT' })),
  ]
}
