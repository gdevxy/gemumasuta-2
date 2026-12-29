import type { Atmosphere, DayTime, Mood, Season, Weather } from '@/api/contract'

const LIST = new Intl.ListFormat('en-GB')

/** "Ines, Tolliver and Koh" */
export const listed = (words: string[]) => LIST.format(words)

export const MOODS: Record<Mood, string> = {
  STREET: 'Street', INTERIOR: 'Indoors', INDUSTRIAL: 'Industrial', CLINICAL: 'Clinical', OPEN_ROAD: 'Open road', SKYLINE: 'Skyline',
  TAVERN: 'Tavern', VILLAGE: 'Village', FOREST: 'Forest', MOUNTAINS: 'Mountains', DUNGEON: 'Underground', HALL: 'Great hall',
  SALON: 'Old gallery', CRYPT: 'Lived-in cellar', CLUB: 'Night club', CEMETERY: 'Cemetery', FLAT: 'Old flat',
}

export const DAY_TIMES: Record<DayTime, string> = { MORNING: 'Morning', DAY: 'Day', EVENING: 'Evening', NIGHT: 'Night' }
export const SEASONS: Record<Season, string> = { SPRING: 'Spring', SUMMER: 'Summer', AUTUMN: 'Autumn', WINTER: 'Winter' }
export const WEATHERS: Record<Weather, string> = { CLEAR: 'Clear', RAIN: 'Rain', SNOW: 'Snow', FOG: 'Fog' }

/** "Winter, night, snow", or "Night" when nobody said more */
export function atmosphereInWords({ time, season, weather }: Atmosphere) {
  const words = [season && SEASONS[season], DAY_TIMES[time], weather && WEATHERS[weather]].filter(Boolean).join(', ').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
