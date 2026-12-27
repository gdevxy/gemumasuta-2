import { Color } from 'three'
import type { Air } from '../air/weather'

/** The world around a map, which nobody sees except in whatever shines. */
interface Surroundings { above: string; far: string; strength: number; sun: string; signs: number }

const DAY: Surroundings = { above: '#7fa6d8', far: '#dfe8ee', strength: 1, sun: '#fff0d0', signs: 0 }
const DUSK: Surroundings = { above: '#59648c', far: '#f0a070', strength: 0.7, sun: '#ffb070', signs: 0 }
const NIGHT: Surroundings = { above: '#1b2a4c', far: '#4a6490', strength: 0.75, sun: '#a8c0ec', signs: 0 }
const CITY: Surroundings = { above: '#161c30', far: '#3f4c68', strength: 0.5, sun: '#8a9ad8', signs: 1 }

/** What hangs above a room: the ceiling, the walls below it, and how much of it is lamps. */
const CEILINGS: Record<Air['look'], [high: string, low: string, lamps: number]> = {
  city: ['#8a96a6', '#3c4450', 1], works: ['#6f7a80', '#3c464c', 0.7], hearth: ['#6b5138', '#2a2420', 0], dungeon: ['#3c3b40', '#26262c', 0], cave: ['#5a6672', '#2a3038', 0],
  meadow: ['#6b5138', '#2a2420', 0], frost: ['#6b5138', '#2a2420', 0], desert: ['#8a7050', '#40342a', 0],
}

const around = ({ hour, look }: Air) => (hour === 'day' ? DAY : hour === 'dusk' ? DUSK : look === 'city' || look === 'works' ? CITY : NIGHT)

export const surroundingsOf = (air: Air) => {
  const { above, far, strength, sun, signs } = around(air)
  const scaled = (color: string, by = strength) => new Color(color).multiplyScalar(by)
  const [high, low, lamps] = CEILINGS[air.look]
  return { above: scaled(above), far: scaled(far), sun: scaled(sun, air.hour === 'day' ? 2.4 : 1), signs, ceiling: scaled(high, 0.5), corner: scaled(low, 0.5), panels: lamps }
}

/** Worked out for one direction at a time. Rough things ask in many directions, so nothing has to be blurred. */
export const SURROUNDINGS = /* glsl */ `
uniform vec3 uAbove, uFar, uGleam, uCeiling, uCorner; uniform float uSigns, uPanels;
vec3 surroundings(vec3 d, float roof) {
  float up = clamp(d.y, 0., 1.);
  vec3 sky = mix(uFar, uAbove, pow(up, .55)) * (.72 + .6 * noise(d.xz / (d.y + .35) * 2.1 + 4.));
  float toSun = max(dot(d, normalize(vec3(-.62, 1., -.7))), 0.);
  sky += uGleam * (pow(toSun, 90.) + .06 * pow(toSun, 6.));
  if (uSigns > 0.) {
    float turn = atan(d.z, d.x) * 5., cell = floor(turn), lit = hash(vec2(cell, 3.));
    float sign = smoothstep(.12, .2, d.y) * smoothstep(.62, .5, d.y) * step(.45, lit) * smoothstep(.5, .3, abs(fract(turn) - .5));
    sky += uSigns * sign * mix(vec3(1.3, .12, .62), vec3(.1, .85, 1.3), step(.72, lit)) * .6;
  }
  vec2 panel = abs(fract(d.xz / (d.y + .2) * .9) - .5);
  vec3 room = mix(uCorner, uCeiling, up) * (.7 + 2. * uPanels * smoothstep(.3, .2, max(panel.x, panel.y)));
  return mix(sky * step(0., d.y) + uFar * .3 * step(d.y, 0.), room, roof);
}
`
