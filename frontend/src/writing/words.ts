import type { Mood } from '@/api/contract'

const LIST = new Intl.ListFormat('en-GB')

/** "Ines, Tolliver and Koh" */
export const listed = (words: string[]) => LIST.format(words)

export const MOODS: Record<Mood, string> = {
  STREET: 'Street', INTERIOR: 'Indoors', INDUSTRIAL: 'Industrial', CLINICAL: 'Clinical', OPEN_ROAD: 'Open road', SKYLINE: 'Skyline',
  TAVERN: 'Tavern', VILLAGE: 'Village', FOREST: 'Forest', MOUNTAINS: 'Mountains', DUNGEON: 'Underground', HALL: 'Great hall',
}
