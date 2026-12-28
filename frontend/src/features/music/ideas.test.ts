import { expect, it } from 'vitest'
import type { GameKey, Mood } from '@/api/contract'
import { ideasFor } from './ideas'

const words = (...asked: Parameters<typeof ideasFor>) => ideasFor(...asked).map(({ words: phrase }) => phrase)

it('knows what a place sounds like in its weather', () => {
  expect(words({ game: 'shadowrun-6e', mood: 'STREET', atmosphere: { time: 'EVENING', season: null, weather: 'RAIN' }, fight: false })).toContain('rainy neon city ambience')
  expect(words({ game: 'draw-steel', mood: 'FOREST', atmosphere: { time: 'NIGHT', season: 'WINTER', weather: 'SNOW' }, fight: false })).toContain('snowy night forest ambience')
})

it('leaves the weather outside', () => {
  expect(words({ game: 'fifth-edition', mood: 'TAVERN', atmosphere: { time: 'NIGHT', season: null, weather: 'RAIN' }, fight: false })).toEqual([
    'medieval fantasy tavern music', 'busy tavern ambience', 'medieval fantasy ambient music',
  ])
})

it('adds music for a fight only when there is one', () => {
  expect(ideasFor({ game: 'draw-steel', mood: 'HALL', fight: false }).some(({ during }) => during === 'FIGHT')).toBe(false)
  expect(ideasFor({ game: 'draw-steel', mood: 'HALL', fight: true }).filter(({ during }) => during === 'FIGHT')).toHaveLength(2)
})

const GAMES: GameKey[] = ['shadowrun-6e', 'paranoia-perfect', 'fifth-edition', 'draw-steel']
const MOODS: (Mood | undefined)[] = [undefined, 'STREET', 'INTERIOR', 'INDUSTRIAL', 'CLINICAL', 'OPEN_ROAD', 'SKYLINE', 'TAVERN', 'VILLAGE', 'FOREST', 'MOUNTAINS', 'DUNGEON', 'HALL']

it.each(GAMES)('never leaves anybody empty-handed in %s', (game) => {
  for (const mood of MOODS) {
    const phrases = words({ game, mood, fight: true })
    expect(phrases.length).toBeGreaterThanOrEqual(4)
    expect(new Set(phrases).size).toBe(phrases.length)
    for (const phrase of phrases) expect(phrase).toMatch(/^[a-z\d]+( [a-z\d]+)+$/)
  }
})
