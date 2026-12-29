import '@fontsource/alegreya/800.css'
import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import './tokens.css'
import type { Face } from '../face'
import { Emblem } from './Emblem'
import { Sleeve } from './Sleeve'

export const face: Face = {
  name: 'Fifth Edition',
  order: 3,
  pictures: 'photos', maps: 'fantastic', portraits: 'crest',
  front: 'TAVERN', work: 'VILLAGE', covers: ['FOREST', 'VILLAGE', 'TAVERN', 'MOUNTAINS', 'DUNGEON'],
  badlyHurt: 'bloodied',
  examples: ['The mill turns at night, and nobody has brought it any grain', 'A dragon would like to hire a lawyer', 'The village buried the same man three times this winter'],
  vignettes: ['TAVERN', 'VILLAGE', 'FOREST'],
  music: {
    style: 'medieval fantasy',
    story: ['medieval fantasy ambient music', 'fantasy roleplaying background music'],
    fight: ['fantasy battle music', 'fantasy boss fight music'],
  },
  book: { signs: /\b(d ?(&|n|and) ?d|dungeons?( and| &)? dragons?|donjons|(?<!^vampires )5e|5\.5e?|5th edition|fifth edition|srd|phb|dmg|dungeon master'?s?|player'?s handbook)\b/, common: true },
  Emblem,
  sleeve: {
    Art: Sleeve,
    calm: [['#b98243', '#3a2110', '#e6c48c'], ['#8d5a33', '#2a170c', '#d9ae74'], ['#5d7a52', '#1d2a18', '#d8cf9c'], ['#4d6b86', '#17222e', '#d6cfae']],
    fight: ['#a33a28', '#33100a', '#eebf8b'],
  },
}
