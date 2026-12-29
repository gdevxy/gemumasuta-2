import '@fontsource/m-plus-rounded-1c/latin-500.css'
import '@fontsource/m-plus-rounded-1c/latin-700.css'
import '@fontsource/m-plus-rounded-1c/latin-900.css'
import '@fontsource/m-plus-rounded-1c/latin-ext-500.css'
import '@fontsource/m-plus-rounded-1c/latin-ext-700.css'
import '@fontsource/m-plus-rounded-1c/latin-ext-900.css'
import './tokens.css'
import type { Face } from '../face'
import { Emblem } from './Emblem'
import { Sleeve } from './Sleeve'

export const face: Face = {
  name: 'Paranoia',
  order: 2,
  pictures: 'posters', maps: 'drawn', portraits: 'badge',
  front: 'INTERIOR', work: 'INTERIOR', covers: ['SKYLINE', 'STREET', 'INTERIOR', 'INDUSTRIAL', 'OPEN_ROAD'],
  badlyHurt: 'badly hurt',
  examples: ['A sector has been perfectly happy for 211 days', 'The team must return a balloon', 'Everyone has been promoted, including the furniture'],
  vignettes: [],
  music: {
    style: 'retro futuristic',
    story: ['cheerful elevator music', '1950s retro futuristic music'],
    fight: ['frantic chase music', 'circus march instrumental'],
  },
  book: { signs: /\b(paranoia|alpha complex|friend computer)\b/ },
  Emblem,
  sleeve: {
    Art: Sleeve,
    calm: [['#ffd23d', '#ff9a3d', '#3f9bf5'], ['#ffd23d', '#fffefa', '#3fc779'], ['#ffd23d', '#8c6cf0', '#ff9a3d'], ['#ffd23d', '#3f9bf5', '#8c6cf0']],
    fight: ['#ffd23d', '#fffefa', '#e0293e'],
  },
}
