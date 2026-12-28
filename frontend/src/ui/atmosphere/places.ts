import type { Mood } from '@/api/contract'
import { type Feeling, variesIn, visibleIn } from './pictures'

/** Something in a picture that burns or shines: what it is, its spot, and how large it is there. */
export type Shining = readonly [kind: string, x: number, y: number, reach: number]

const float = (value: number) => value.toFixed(1)

const WARM = 'vec3(1., .78, .5)'
const GREEN: readonly Mood[] = ['VILLAGE', 'FOREST', 'OPEN_ROAD']

/** What the air of a room carries, and that of a picture which nobody here has seen. */
const USUAL: Record<Mood, string> = {
  STREET: 'rain(.8);',
  SKYLINE: 'rain(.75);',
  INTERIOR: 'mist(1., .1, 380., vec2(.014, .008)); dust(.8, vec3(1., .86, .72));',
  INDUSTRIAL: 'mist(1., .34, 420., vec2(.02, .004)); dust(.35, vec3(.9));',
  CLINICAL: 'mist(1., .14, 460., vec2(.012, -.01)); dust(.7, vec3(.8, 1., .95));',
  OPEN_ROAD: 'mist(1., .26, 480., vec2(.03, .003)); dust(.7, vec3(1., .88, .74));',
  TAVERN: `dust(1.4, ${WARM});`,
  VILLAGE: 'mist(1., .22, 420., vec2(.014, .003));',
  FOREST: 'mist(1., .3, 440., vec2(.016, .003)); dust(.5, vec3(1., .95, .75));',
  MOUNTAINS: 'snow(.85, vec3(1., .97, .96));',
  DUNGEON: `mist(1., .2, 360., vec2(.012, -.004)); dust(1.3, ${WARM});`,
  HALL: `dust(1.5, ${WARM});`,
}

function clear(mood: Mood, { time, season }: Feeling) {
  const haze = time === 'MORNING' ? 'mist(band(120., 330., 520., at.y), .3, 420., vec2(.014, .003));' : ''
  if (!GREEN.includes(mood)) return `${haze} dust(.3, vec3(1., .93, .84));`
  if (season === 'AUTUMN') return `${haze} leaves(.95, vec3(.82, .36, .08), vec3(.86, .58, .14), 1.);`
  if (season === 'SPRING') return `${haze} leaves(.8, vec3(1., .82, .87), vec3(1., .94, .95), .55);`
  if (season === 'SUMMER' && time === 'NIGHT') return `${haze} fireflies(vec4(60., 190., 880., 330.), .9, 1.9);`
  if (season === 'SUMMER') return `${haze} dust(.8, vec3(1., .95, .75));`
  return haze
}

function weather(mood: Mood, atmosphere: Feeling) {
  const light = { MORNING: '.92', DAY: '1.', EVENING: '.72', NIGHT: '.6' }[atmosphere.time]
  switch (atmosphere.weather) {
    case 'RAIN': return 'rain(.85); mist(1., .12, 420., vec2(.04, .004));'
    case 'SNOW': return `snow(.9, vec3(.94, .97, 1.) * ${light});`
    case 'FOG': return 'mist(1., .5, 420., vec2(.022, .003)); mist(band(200., 380., 560., at.y), .4, 210., vec2(-.016, .002));'
    case 'CLEAR': return clear(mood, atmosphere)
  }
}

function shining([kind, x, y, reach]: Shining, index: number) {
  const spot = `vec2(${float(x)}, ${float(y)})`
  const seed = float(index + 1)
  switch (kind) {
    case 'fire': return `fire(${spot}, ${float(Math.min(60 + reach * 9, 260))}, .34, ${seed}); embers(${spot}, vec2(${float(12 + reach * 2)}, ${float(50 + reach * 7)}), .9, ${seed});`
    case 'neon': return `hum(${spot}, ${float(30 + reach * 2)}, .5, ${seed});`
    case 'lamp': return `hum(${spot}, ${float(30 + reach * 5)}, .16, ${seed});`
    default: return ''
  }
}

/** What happens behind a page. Without an atmosphere it is a picture that somebody brought, and nobody knows what it shows. */
export function happeningsOf(mood: Mood, atmosphere: Feeling | null, lights: readonly Shining[]) {
  const happening = atmosphere && variesIn(mood).includes('weather') ? weather(mood, visibleIn(mood, atmosphere)) : USUAL[mood]
  return `void happen() {\n${lights.map(shining).join('\n')}\n${happening}\n}`
}
