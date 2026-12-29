import '@fontsource/grenze/800.css'
import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import './tokens.css'
import type { Face } from '../face'
import { Emblem } from './Emblem'
import { Sleeve } from './Sleeve'

export const face: Face = {
  name: 'Draw Steel',
  order: 4,
  pictures: 'photos', maps: 'fantastic', portraits: 'crest',
  front: 'HALL', work: 'MOUNTAINS', covers: ['MOUNTAINS', 'HALL', 'DUNGEON', 'FOREST', 'VILLAGE'],
  badlyHurt: 'winded',
  examples: ['Hold the bridge until the last cart is across', 'A warlord asks for shelter from something worse', 'The old empire left one fortress locked, from the outside'],
  vignettes: ['MOUNTAINS', 'DUNGEON', 'HALL'],
  music: {
    style: 'epic fantasy',
    story: ['epic fantasy ambient music', 'heroic orchestral background music'],
    fight: ['epic orchestral battle music', 'war drums instrumental'],
  },
  book: { signs: /\b(draw ?steel|mcdm|orden)\b/ },
  Emblem,
  sleeve: {
    Art: Sleeve,
    calm: [['#e8d3ae', '#b07c2c', '#33202e'], ['#dcc7b0', '#77808f', '#1f2333'], ['#e6d6b4', '#6f8a63', '#1f2b22'], ['#e2cdb8', '#8c5f86', '#2c1a33']],
    fight: ['#f0cfa0', '#c4452b', '#3a100c'],
  },
}
