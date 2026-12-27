import type { Mood } from '@/api/contract'

export type Photo = 'street' | 'bar' | 'docks' | 'store' | 'pod' | 'road' | 'city' | 'tavern' | 'village' | 'forest' | 'mountains' | 'dungeon' | 'hall'

type Pane = readonly [x: number, y: number, wide: number, high: number]

const float = (value: number) => value.toFixed(1)
const windows = (panes: readonly Pane[]) => panes.map((pane, index) => `window(vec4(${pane.map(float).join(', ')}), ${float(index + 1)});`).join('\n')

const CITY_WINDOWS: readonly Pane[] = [[875.2, 227.9, 4.2, 5.4], [931.3, 194.6, 3.8, 6.2], [971.5, 217.3, 5.8, 7.6], [276.9, 206.3, 5.0, 4.6], [207.3, 212.1, 2.6, 3.8], [780.4, 212.7, 6.2, 5.8], [221.5, 181.9, 3.4, 3.4], [365.8, 160.8, 2, 8], [859.6, 134.2, 3.8, 5.4], [27.9, 186, 6.2, 8.4], [984.2, 154.4, 3.8, 7.6], [248.8, 200, 3.8, 3.8], [90.6, 366.9, 5.0, 7.6], [744.2, 225.2, 2, 5.8], [945.8, 157.5, 3.0, 5.4], [329, 390, 7.6, 8], [242.1, 359, 5.4, 5.0], [808.5, 409.8, 6.6, 5.8], [337.3, 148.5, 7.6, 7.6]]
const STREET_WINDOWS: readonly Pane[] = [[241.3, 257.9, 13.0, 22], [305, 86.9, 9.6, 12.6], [345, 145.4, 3.8, 13.8], [245, 167.5, 12, 24.6], [211, 149.8, 15.8, 29.2], [231.9, 97.1, 13.4, 28.8], [29.4, 55.4, 38.4, 51.2], [289.2, 37.9, 8.8, 24.6], [825.2, 254.4, 22.6, 32.6], [104, 186, 28.4, 37.6], [820.6, 166.9, 22.6, 37.6], [680.8, 68.1, 6.2, 23.4], [163.3, 203.8, 20.4, 30.4], [109.8, 97.3, 26.6, 40.8]]

const WARM = 'vec3(1., .78, .5)'

/** What the air of a mood carries anywhere, even in a picture nobody here has seen. */
const WEATHER: Record<Mood, string> = {
  STREET: 'rain(.8);',
  SKYLINE: 'rain(.75);',
  INTERIOR: 'dust(.8, vec3(1., .86, .72));',
  INDUSTRIAL: 'mist(1., .34, 420., vec2(.02, .004)); dust(.35, vec3(.9));',
  CLINICAL: 'mist(1., .22, 460., vec2(.012, -.01)); dust(.9, vec3(.8, 1., .95));',
  OPEN_ROAD: 'mist(1., .26, 480., vec2(.03, .003)); dust(.7, vec3(1., .88, .74));',
  TAVERN: `dust(1.6, ${WARM});`,
  VILLAGE: 'mist(1., .22, 420., vec2(.014, .003));',
  FOREST: 'mist(1., .3, 440., vec2(.016, .003)); dust(.5, vec3(1., .95, .75));',
  MOUNTAINS: 'snow(.85, vec3(1., .97, .96));',
  DUNGEON: `mist(1., .2, 360., vec2(.012, -.004)); dust(1.5, ${WARM});`,
  HALL: `dust(1.7, ${WARM});`,
}

/** What only happens in one picture, on the very spot where its lights, its water and its sky are. */
const PLACES: Record<Photo, string> = {
  street: `
    wet(smoothstep(318., 350., at.y) * smoothstep(0., 40., at.y - 312. - abs(at.x - 520.) * .2), 306., 4.);
    ${windows(STREET_WINDOWS)}
    hum(vec2(733., 232.), 130., .42, 1.);
    hum(vec2(735., 480.), 90., .5, 1.);
    hum(vec2(597., 117.), 34., .7, 2.);
    hum(vec2(428., 180.), 26., .4, 3.);
    hum(vec2(563., 255.), 20., .7, 4.);
    mist(band(60., 250., 420., at.y) * smoothstep(330., 60., abs(at.x - 510.)), .5, 260., vec2(.03, .01));`,
  city: `
    ${windows(CITY_WINDOWS)}
    traffic(514., 335., 562., 5., 30.);
    breathe(vec2(527., 167.), 60., .22, 7., 0.);
    beacon(vec2(379., 101.), 1.5, 3.4, 0.);
    beacon(vec2(866., 118.), 1.5, 4.1, 2.);
    beacon(vec2(16., 87.), 1.5, 3.7, 4.);
    beacon(vec2(446., 205.), 1.1, 2.9, 1.);
    mist(band(90., 250., 460., at.y), .5, 330., vec2(.018, .003));`,
  docks: `
    wet(smoothstep(300., 330., at.y) * smoothstep(110., 60., abs(at.x - 540.)) + smoothstep(404., 420., at.y), 285., 2.4);
    breathe(vec2(520., 262.), 150., .14, 9., 0.);
    hum(vec2(497., 280.), 34., .6, 2.);
    hum(vec2(575., 250.), 18., .6, 3.);
    rays(vec2(522., 262.), -1.5708, 1.5, 330., .1, vec3(1., .8, .66));
    mist(band(60., 260., 470., at.y), .55, 300., vec2(.03, .005));`,
  store: `
    wet(smoothstep(300., 325., at.y) * smoothstep(20., 60., at.y - 290. - abs(at.x - 500.) * .36), 290., 2.4);
    hum(vec2(700., 90.), 120., .6, 1.);
    hum(vec2(578., 235.), 44., .6, 2.);
    hum(vec2(578., 415.), 34., .6, 2.);
    mist(band(20., 270., 480., at.y), .55, 300., vec2(.03, .005));`,
  pod: `
    wet(smoothstep(440., 470., at.y), 400., 2.);
    breathe(vec2(545., 270.), 240., .1, 8., 0.);
    rays(vec2(545., 240.), 3.1416, .9, 420., .14, vec3(.6, 1., .92));
    rays(vec2(545., 240.), 0., .9, 420., .14, vec3(.6, 1., .92));
    breathe(vec2(86., 46.), 30., .3, 7., 1.);
    breathe(vec2(62., 232.), 30., .3, 5.5, 2.);
    breathe(vec2(848., 203.), 14., .3, 5., 3.);
    breathe(vec2(287., 199.), 14., .3, 6., 4.);
    mist(band(120., 420., 600., at.y), .4, 240., vec2(.02, -.004));`,
  road: `
    wet(smoothstep(372., 400., at.y), 330., 1.2);
    breathe(vec2(485., 285.), 200., .09, 6., 0.);
    rays(vec2(485., 285.), -1.5708, 2., 420., .14, vec3(1., .84, .68));
    hum(vec2(130., 200.), 150., .3, 5.);
    mist(band(120., 290., 460., at.y), .5, 260., vec2(.045, .004));`,
  bar: `
    discs(.3);
    breathe(vec2(428., 160.), 120., .1, 9., 0.);
    breathe(vec2(760., 130.), 110., .1, 11., 2.);
    mist(1., .24, 380., vec2(.014, .008));`,
  tavern: `
    flame(vec2(502., 330.), vec2(24., 42.), 1., 3.);
    fire(vec2(502., 310.), 190., .34, 1.);
    fire(vec2(485., 118.), 110., .3, 2.);
    fire(vec2(497., 192.), 60., .3, 3.);
    fire(vec2(197., 355.), 70., .4, 4.);
    fire(vec2(331., 315.), 34., .4, 5.);
    fire(vec2(715., 338.), 60., .4, 6.);
    fire(vec2(636., 312.), 34., .4, 7.);
    fire(vec2(60., 220.), 230., .13, 1.);
    fire(vec2(940., 220.), 230., .13, 1.);
    embers(vec2(502., 318.), vec2(34., 60.), .9, 2.);`,
  village: `
    float left = at.x - 200. - at.y * .9, right = 788. - at.y * .98 - at.x;
    float open = smoothstep(290., 230., at.y) * smoothstep(-6., 6., min(left, right)) * smoothstep(.17, .27, bright(here));
    drift(smoothstep(230., 150., at.y) * smoothstep(20., 60., min(min(left, right), max(abs(at.x - 488.) - 28., 128. - at.y))), vec2(30., -3.), 42.);
    vec3 plume = blurred(6.) * .5 + vec3(.33, .3, .35);
    smoke(vec2(336., 160.), 210., 25., .95 * open, plume);
    smoke(vec2(664., 135.), 190., 25., .95 * open, plume);
    fire(vec2(718., 250.), 120., .2, 1.);
    fire(vec2(424., 294.), 44., .3, 2.);
    fire(vec2(540., 300.), 40., .3, 3.);
    fire(vec2(155., 62.), 70., .16, 4.);
    fire(vec2(130., 258.), 80., .16, 5.);
    fire(vec2(762., 137.), 50., .16, 6.);
    mist(band(240., 335., 430., at.y), .6, 230., vec2(.02, .003));`,
  forest: `
    rays(vec2(640., -260.), 1.9, .75, 900., .3, vec3(.92, 1., .92));
    fire(vec2(556., 300.), 110., .26, 1.);
    mist(band(170., 340., 440., at.y), .55, 240., vec2(.022, .003));
    fireflies(vec4(120., 130., 800., 330.), .9, 2.1);`,
  mountains: `
    drift(smoothstep(150., 90., at.y) * smoothstep(900., 850., at.x), vec2(46., 4.), 60.);
    mist(band(190., 320., 420., at.y), .5, 320., vec2(.03, .002));`,
  dungeon: `
    flame(vec2(206., 229.), vec2(7., 38.), .4, 2.);
    fire(vec2(206., 215.), 210., .42, 1.);
    fire(vec2(520., 90.), 260., .16, 1.);
    breathe(vec2(503., 265.), 60., .24, 9., 0.);
    embers(vec2(207., 212.), vec2(30., 120.), 1., 4.);
    mist(band(180., 330., 470., at.y), .45, 220., vec2(.02, -.003));`,
  hall: `
    flame(vec2(324., 362.), vec2(24., 64.), 1., 1.);
    flame(vec2(657., 362.), vec2(24., 64.), 1., 5.);
    flame(vec2(433., 345.), vec2(9., 26.), 1., 2.);
    flame(vec2(566., 345.), vec2(9., 26.), 1., 3.);
    fire(vec2(324., 335.), 170., .38, 1.);
    fire(vec2(657., 335.), 170., .38, 2.);
    fire(vec2(433., 332.), 60., .34, 3.);
    fire(vec2(566., 332.), 60., .34, 4.);
    embers(vec2(324., 335.), vec2(60., 260.), 1.2, 1.);
    embers(vec2(657., 335.), vec2(60., 260.), 1.2, 6.);
    rays(vec2(502., 200.), 1.5708, 1.1, 330., .18, vec3(1., .92, .74));`,
}

/** What happens behind a page. Without a photo of ours, nobody knows where the lights of the picture are. */
export const happeningsOf = (mood: Mood, photo: Photo | null) => `void happen() {\n${photo ? PLACES[photo] : ''}\n${WEATHER[mood]}\n}`
