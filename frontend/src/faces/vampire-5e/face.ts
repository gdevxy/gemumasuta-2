import '@fontsource/ibarra-real-nova/500.css'
import '@fontsource/ibarra-real-nova/600.css'
import '@fontsource/ibarra-real-nova/500-italic.css'
import '@fontsource/castoro/400.css'
import '@fontsource/castoro/700.css'
import './tokens.css'
import type { Face } from '../face'
import darkPack from './dark-pack.webp'
import { Emblem } from './Emblem'
import { Sleeve } from './Sleeve'

const OTHER_GAMES = /\b(d ?(&|n|and) ?d|dungeons?|srd|phb|dmg|monsters?|bestiary|race|subclass|masquerade (ball|of))\b/
const NAMES = /\b(masquerade|mascarade|maskerade|mascarada|camarilla|vt ?m)\b|\bvt ?m ?v? ?5/
const EDITION = /(?<!\b(the|an?|of|to) )\bvampir[eio] (- )?((v ?5|5(e|th)?|fifth|core\w*|players?|storytellers?|companion|quickstart|anarchs?)\b|.* by night\b)/
const SHORT = /(?<![a-z] )\bv ?5[ -]+(core\w*|players?|storytellers?|companion|quickstart|anarchs?)\b/
const BOOKS = new RegExp(`^(?!.*${OTHER_GAMES.source}).*(${[NAMES, EDITION, SHORT].map((sign) => sign.source).join('|')})`)

export const face: Face = {
  name: 'Vampire',
  order: 5,
  pictures: 'photos', maps: 'modern', portraits: 'crest',
  front: 'SALON', work: 'CRYPT', covers: ['SALON', 'CRYPT', 'CEMETERY', 'CLUB'],
  badlyHurt: 'impaired',
  examples: ['Somebody has sent flowers to a grave that is still empty', 'The oldest guest has asked what a telephone is for', 'Every mirror in the house has been turned to the wall, except one'],
  vignettes: ['SALON', 'CRYPT', 'CLUB', 'CEMETERY', 'FLAT'],
  music: {
    style: 'gothic',
    story: ['dark chamber music', 'slow cello ambient'],
    fight: ['tense string quartet', 'dark orchestral chase music'],
  },
  book: { signs: BOOKS },
  Emblem,
  sleeve: {
    Art: Sleeve,
    calm: [['#c9a866', '#5b4220', '#17110c'], ['#b9b2a2', '#4b463c', '#13110f'], ['#b98a5a', '#4d2f18', '#160f0b'], ['#a9a584', '#45432c', '#12110c']],
    fight: ['#c9a866', '#7a1512', '#1a0706'],
  },
  hours: ['NIGHT', 'EVENING'],
  turnHelp: 'Those already fighting hand to hand go first, then shots, then new attacks, then everybody else.',
  ownersSign: { picture: darkPack, name: 'Dark Pack' },
  signature: () => import('./signature'),
}
