import '@fontsource-variable/sofia-sans'
import '@fontsource/sofia-sans-extra-condensed/800.css'
import './tokens.css'
import './mark.css'
import type { Face } from '../face'
import { Emblem } from './Emblem'
import { Sleeve } from './Sleeve'

export const face: Face = {
  name: 'Shadowrun',
  order: 1,
  pictures: 'photos', maps: 'modern', portraits: 'neon',
  front: 'STREET', work: 'INDUSTRIAL', covers: ['SKYLINE', 'STREET', 'INTERIOR', 'INDUSTRIAL', 'OPEN_ROAD'],
  badlyHurt: 'badly hurt',
  examples: ['A truck of tuna leaves the docks at four, and there is no tuna', 'A wedding both families want stopped', 'Somebody is stealing one minute from every clock in Tacoma'],
  vignettes: ['SKYLINE', 'STREET', 'INTERIOR', 'INDUSTRIAL', 'OPEN_ROAD', 'CLINICAL'],
  music: {
    style: 'cyberpunk',
    story: ['cyberpunk ambient mix', 'dark synthwave instrumental'],
    fight: ['cyberpunk combat music', 'aggressive industrial instrumental'],
  },
  book: { signs: /\b(shadowrun|sr ?[1-6]e?|cat ?28\d{3}\w?|sixth world)\b/ },
  Emblem,
  sleeve: {
    Art: Sleeve,
    calm: [['#94efd0', '#0f6d5a', '#0c2a28'], ['#f7d780', '#a4530f', '#2a200c'], ['#a6ceff', '#2b4fa8', '#101d38'], ['#d3bcff', '#6a35b0', '#1f1236']],
    fight: ['#ff7960', '#7d1608', '#330d07'],
  },
}
