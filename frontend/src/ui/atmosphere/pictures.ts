import type { Atmosphere, DayTime, Mood } from '@/api/contract'
import { pick } from '../hash'

const OUTSIDE = ['time', 'season', 'weather'] as const
const WITH_WINDOWS = ['time'] as const
const CLOSED = [] as const

/** An atmosphere in which everything is known. */
export type Feeling = { [Part in keyof Atmosphere]: NonNullable<Atmosphere[Part]> }

type Part = keyof Feeling
type Usual = readonly [Feeling, ...Feeling[]]

const air = (time: Feeling['time'], season: Feeling['season'] = 'SUMMER', weather: Feeling['weather'] = 'CLEAR'): Feeling => ({ time, season, weather })

/** How a place can be shown, and how it looks while nobody has said anything about it. */
const PLACES: Record<Mood, { varies: readonly Part[]; usual: Usual }> = {
  STREET: { varies: OUTSIDE, usual: [air('NIGHT', 'AUTUMN', 'RAIN'), air('EVENING', 'SUMMER'), air('NIGHT', 'SPRING', 'FOG')] },
  SKYLINE: { varies: OUTSIDE, usual: [air('NIGHT', 'SUMMER', 'RAIN'), air('EVENING', 'AUTUMN'), air('NIGHT', 'WINTER')] },
  INDUSTRIAL: { varies: OUTSIDE, usual: [air('NIGHT', 'AUTUMN', 'FOG'), air('EVENING', 'SUMMER', 'RAIN'), air('MORNING', 'AUTUMN', 'FOG')] },
  OPEN_ROAD: { varies: OUTSIDE, usual: [air('EVENING', 'SUMMER'), air('MORNING', 'AUTUMN', 'FOG'), air('NIGHT', 'SUMMER')] },
  VILLAGE: { varies: OUTSIDE, usual: [air('EVENING', 'SUMMER'), air('MORNING', 'SPRING'), air('EVENING', 'AUTUMN', 'FOG')] },
  FOREST: { varies: OUTSIDE, usual: [air('MORNING', 'SUMMER'), air('DAY', 'AUTUMN', 'FOG'), air('EVENING', 'SPRING')] },
  MOUNTAINS: { varies: OUTSIDE, usual: [air('MORNING', 'WINTER'), air('EVENING', 'SUMMER'), air('DAY', 'WINTER', 'SNOW')] },
  CEMETERY: { varies: OUTSIDE, usual: [air('NIGHT', 'AUTUMN'), air('EVENING', 'AUTUMN', 'FOG'), air('NIGHT', 'WINTER', 'SNOW')] },
  INTERIOR: { varies: WITH_WINDOWS, usual: [air('NIGHT'), air('EVENING')] },
  TAVERN: { varies: WITH_WINDOWS, usual: [air('EVENING'), air('NIGHT')] },
  HALL: { varies: WITH_WINDOWS, usual: [air('DAY'), air('EVENING')] },
  SALON: { varies: WITH_WINDOWS, usual: [air('NIGHT'), air('EVENING')] },
  FLAT: { varies: WITH_WINDOWS, usual: [air('NIGHT'), air('EVENING')] },
  CLINICAL: { varies: CLOSED, usual: [air('NIGHT')] },
  DUNGEON: { varies: CLOSED, usual: [air('NIGHT')] },
  CRYPT: { varies: CLOSED, usual: [air('NIGHT')] },
  CLUB: { varies: CLOSED, usual: [air('NIGHT')] },
}

export const variesIn = (mood: Mood): readonly Part[] => PLACES[mood].varies

/** Snow and winter come together. */
const wintry = (feeling: Feeling): Feeling => (feeling.weather === 'SNOW' ? { ...feeling, season: 'WINTER' } : feeling)

/** The usual looks of a place at the first of these hours it is usually seen at. If there is none, all of them at the dearest hour. */
function usualAt(mood: Mood, hours: readonly DayTime[]): Usual {
  const { usual } = PLACES[mood]
  const [dearest] = hours
  if (!dearest) return usual
  for (const hour of hours) {
    const [first, ...others] = usual.filter(({ time }) => time === hour)
    if (first) return [first, ...others]
  }
  const [first, ...others] = usual
  return [{ ...first, time: dearest }, ...others.map((feeling) => ({ ...feeling, time: dearest }))]
}

/** What a scene feels like. What was never told follows the usual look of its place, which stays the same for a scene. `hours` are those a game prefers. */
export function atmosphereOf(mood: Mood, atmosphere: Atmosphere | null | undefined, seed = '', hours: readonly DayTime[] = []): Feeling {
  const looks = usualAt(mood, hours)
  const usual = seed ? pick(looks, seed) : looks[0]
  if (!atmosphere) return usual
  const { time, season, weather } = atmosphere
  const now = changed(usual, { time, ...(season && { season }) })
  return weather ? changed(now, { weather }) : now
}

export function changed(now: Feeling, change: Partial<Feeling>): Feeling {
  const leavesWinter = now.weather === 'SNOW' && change.season !== undefined && change.season !== 'WINTER'
  return wintry({ ...now, ...(leavesWinter && { weather: 'CLEAR' }), ...change })
}

/** What to remember after a choice. Nobody chose what a place does not show, so that stays as it was. */
export function chosen(mood: Mood, atmosphere: Atmosphere | null, change: Partial<Feeling>, seed = '', hours: readonly DayTime[] = []): Atmosphere {
  const now = atmosphereOf(mood, atmosphere, seed, hours)
  if (variesIn(mood).includes('weather')) return changed(now, change)
  return { time: now.time, season: atmosphere?.season ?? null, weather: atmosphere?.weather ?? null, ...change }
}

/** The part of an atmosphere that can be seen in a place. */
export function visibleIn(mood: Mood, feeling: Feeling): Feeling {
  const { varies, usual } = PLACES[mood]
  if (varies === OUTSIDE) return wintry(feeling)
  return { ...usual[0], ...(varies === WITH_WINDOWS && { time: feeling.time }) }
}

export function pictureOf(mood: Mood, feeling: Feeling) {
  const { time, season, weather } = visibleIn(mood, feeling)
  return `${mood}/${time}-${season}-${weather}`.toLowerCase()
}

export type PictureSize = 'full' | 'medium' | 'small'

/** `medium` is enough for a card, and `small` for anything up to the size of a hand. */
export const addressOf = (picture: string, size: PictureSize = 'full') => `/scenes/${picture}${size === 'full' ? '' : `-${size}`}.avif`
