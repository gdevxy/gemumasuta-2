import type { Atmosphere, GameKey, Mood, Track, Weather } from '@/api/contract'
import { faceOf } from '@/faces'

export interface Setting { game: GameKey; /** Missing for a whole story. */ mood?: Mood; atmosphere?: Atmosphere | null; fight: boolean }
export interface Idea { words: string; during: Track['during'] }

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
  SALON: { music: 'chamber music', sound: 'old house clock', outside: false },
  CRYPT: { music: 'crypt music', sound: 'candle lit cellar', outside: false },
  CLUB: { music: 'night club music', sound: 'night club next door', outside: false },
  CEMETERY: { music: 'cemetery music', sound: 'cemetery wind', outside: true },
  FLAT: { music: 'quiet piano music', sound: 'small kitchen at night', outside: false },
}

const WEATHERS: Record<Weather, string> = { CLEAR: '', RAIN: 'rainy', SNOW: 'snowy', FOG: 'foggy' }

function feelingOf(atmosphere: Atmosphere | null | undefined) {
  if (!atmosphere) return ''
  return [atmosphere.weather && WEATHERS[atmosphere.weather], atmosphere.time === 'NIGHT' && 'night'].filter(Boolean).join(' ')
}

/** What to search for when nobody else has an idea. In English, because most of what there is has an English name. */
export function ideasFor({ game, mood, atmosphere, fight }: Setting): Idea[] {
  const { style, story, fight: fighting } = faceOf(game).music
  const place = mood && PLACES[mood]
  const scene = place
    ? [`${style} ${place.music}`, `${[place.outside && feelingOf(atmosphere), place.sound, 'ambience'].filter(Boolean).join(' ')}`, story[0] ?? style]
    : story
  return [
    ...scene.map((words): Idea => ({ words, during: 'SCENE' })),
    ...(fight ? fighting : []).map((words): Idea => ({ words, during: 'FIGHT' })),
  ]
}
