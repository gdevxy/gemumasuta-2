import type { Face, SleeveColours } from './face'

const HOOD = 'M24 6.5C16 8.5 13 15 13 22c0 3-1 5-3.4 7.4C7.5 31.6 6.6 35 6.5 41h35c-.1-6-1-9.4-3.1-11.6C36 27 35 25 35 22c0-7-3-13.5-11-15.5Z'
const FACE = 'M24 13.6c-4.4 1.7-6.4 5.4-6.4 9.8 0 4.2 2.3 7.4 6.4 9.4 4.1-2 6.4-5.2 6.4-9.4 0-4.4-2-8.1-6.4-9.8Z'
const VISOR = 'M17.4 22l6.6 2.4 6.6-2.4'

/** Somebody under a hood, bent from two tubes of neon. */
const Runner = () => (
  <>
    <rect x="1.5" y="1.5" width="45" height="45" rx="5" fill="#0a1218" stroke="#2c3c42" strokeWidth="1.5" />
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={`${HOOD}${FACE}`} stroke="#ff4a3c" strokeWidth="6.5" opacity=".26" />
      <path d={`${HOOD}${FACE}`} stroke="#ff6a52" strokeWidth="2.7" />
      <path d={HOOD} stroke="#ffd9cc" strokeWidth=".8" />
      <path d={VISOR} stroke="#4ff5d0" strokeWidth="8" opacity=".3" />
      <path d={VISOR} stroke="#b4ffec" strokeWidth="3.2" />
    </g>
  </>
)

const TEETH = [0, 60, 120, 180, 240, 300]

const Reel = ({ x, y, colour }: { x: number; y: number; colour: string }) => (
  <g className="turns" style={{ transformOrigin: `${x}px ${y}px` }}>
    <circle cx={x} cy={y} r="6.4" fill="#e9efe9" />
    <circle cx={x} cy={y} r="3.4" fill="#0a1110" />
    {TEETH.map((angle) => <rect key={angle} x={x - 0.8} y={y - 5.6} width="1.6" height="2.8" fill={colour} transform={`rotate(${angle} ${x} ${y})`} />)}
  </g>
)

/** A tape somebody copied for somebody. */
const RunnerSleeve = ({ colours: [label, stripe, night] }: { colours: SleeveColours }) => (
  <>
    <rect width="64" height="64" fill={night} />
    <path d="M0 64L64 0v64z" fill="#fff" opacity=".05" />
    <path d="M5 12h54l2 3v34l-2 3H5l-2-3V15z" fill="#18211f" stroke="#4d5f59" strokeWidth="1.2" />
    <path d="M8 16h48v25H8z" fill={label} />
    <path d="M8 16h48v3.4H8zM8 36h48v2H8z" fill={stripe} />
    <path d="M13 22.4h27" stroke="#0a1110" strokeWidth="1.3" opacity=".6" />
    <rect x="13" y="25" width="38" height="13.6" rx="6.8" fill="#0a1110" />
    <Reel x={20.5} y={31.8} colour={stripe} />
    <Reel x={43.5} y={31.8} colour={stripe} />
    <path d="M28.5 28.6h7v6.4h-7z" fill="#33413d" />
    <path d="M16 52l3-8h26l3 8z" fill="#0f1716" stroke="#4d5f59" strokeWidth="1" />
    <path d="M23 48.4h.01M32 48.4h.01M41 48.4h.01" stroke="#8fa49c" strokeWidth="2.2" strokeLinecap="round" />
  </>
)

/** The friendly computer, on duty. */
const Screen = () => (
  <>
    <circle cx="24" cy="24" r="22.5" fill="#ffd23d" stroke="#1b1240" strokeWidth="3" />
    <path d="M20.5 32h7v5.5h-7z" fill="#1b1240" />
    <rect x="15" y="35.4" width="18" height="4" rx="2" fill="#1b1240" />
    <rect x="8.5" y="10" width="31" height="24" rx="6.5" fill="#1b1240" />
    <rect x="11.7" y="13.2" width="24.6" height="17.6" rx="4" fill="#fffefa" />
    <circle cx="24" cy="20.4" r="5.8" fill="#f0394b" />
    <circle cx="24" cy="20.4" r="2.8" fill="#1b1240" />
    <circle cx="25.4" cy="18.9" r="1.2" fill="#fffefa" />
    <path d="M17.6 26.4q6.4 3.6 12.8 0" fill="none" stroke="#1b1240" strokeWidth="1.9" strokeLinecap="round" />
  </>
)

/** Approved for the enjoyment of everyone. */
const ScreenSleeve = ({ colours: [sun, ring, sky] }: { colours: SleeveColours }) => (
  <>
    <rect width="64" height="64" fill={sky} />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => <path key={angle} d="M32 32L23 -20h18z" fill="#fff" opacity=".2" transform={`rotate(${angle} 32 32)`} />)}
    <g className="turns" style={{ transformOrigin: '32px 32px' }}>
      <circle cx="32" cy="32" r="26" fill="#1b1240" />
      <circle cx="32" cy="32" r="22" fill="none" stroke="#fff" strokeWidth=".8" opacity=".3" />
      <circle cx="32" cy="32" r="18.4" fill="none" stroke="#fff" strokeWidth=".8" opacity=".3" />
      <path d="M32 8a24 24 0 0 1 17 7L40 24a11.5 11.5 0 0 0-8-3.5z" fill="#fff" opacity=".26" />
      <circle cx="32" cy="32" r="13.6" fill={ring} />
      <circle cx="32" cy="32" r="10.8" fill={sun} />
      <path d="M28.3 29.8h.01M35.7 29.8h.01" stroke="#1b1240" strokeWidth="3" strokeLinecap="round" />
      <path d="M26.8 34c1.4 3 3 4 5.2 4s3.8-1 5.2-4" fill="none" stroke="#1b1240" strokeWidth="1.9" strokeLinecap="round" />
    </g>
  </>
)

/** A die with twenty sides, pressed into wax. */
const Seal = () => (
  <>
    <path d="M24 1.6c4 0 5.2 2.3 8.6 3.3 3.3 1 6.3.6 8.3 3.5 2 2.8.9 5.5 2.2 8.7 1.3 3.1 3.5 4.8 3.2 8.2-.3 3.5-2.9 4.7-4.2 7.9-1.2 3.1-.6 6-3.4 8.2-2.7 2.1-5.4 1-8.5 2.4-2.7 1.2-3.9 2.8-6.7 2.7-3.3-.1-4.6-2.2-7.9-3.3-3.1-1-6-.3-8.2-3.1-2.1-2.7-1-5.4-2.4-8.5-1.4-3-3.6-4.4-3.4-7.7.2-3.2 2.6-4.4 3.7-7.5 1.1-3.2.5-6.2 3.2-8.4 2.6-2.1 5.3-1.1 8.4-2.5 2.7-1.2 4-3.9 7.1-3.9Z" fill="#7d1a14" />
    <circle cx="24" cy="23.6" r="17.8" fill="#b3342a" />
    <path d="M8.2 20.5A16.3 16.3 0 0 1 24 7.3" fill="none" stroke="#ee8d7c" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M24 9.7l12.3 7v14L24 37.7l-12.3-7v-14Z" fill="#8d2119" stroke="#ffe9c9" strokeWidth="1.9" strokeLinejoin="round" />
    <path d="M24 16.4l7.3 12.5H16.7Z" fill="#c2473a" stroke="#ffe9c9" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M24 9.7v6.7M36.3 16.7L24 16.4 11.7 16.7l5 12.2-5 1.8M36.3 16.7l-5 12.2 5 1.8M16.7 28.9L24 37.7l7.3-8.8" fill="none" stroke="#ffe9c9" strokeWidth="1.3" strokeLinejoin="round" />
  </>
)

const PETALS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]

/** The carved rose of a lute, and its strings. */
const SealSleeve = ({ colours: [wood, dark, light] }: { colours: SleeveColours }) => (
  <>
    <rect width="64" height="64" fill={wood} />
    <path d="M0 9c20 3 44-4 64 1M0 22c18-3 40 4 64 0M0 45c22 4 40-3 64 1M0 57c20-3 46 3 64-1" fill="none" stroke={dark} strokeWidth="1" opacity=".32" />
    <circle cx="32" cy="32" r="23.5" fill={light} stroke={dark} strokeWidth="1.5" />
    <circle cx="32" cy="32" r="20" fill={dark} />
    <g className="turns turns-slowly" style={{ transformOrigin: '32px 32px' }} fill="none" stroke={light} strokeWidth="1.6">
      {PETALS.map((angle) => <ellipse key={angle} cx="32" cy="21.5" rx="4.6" ry="9" transform={`rotate(${angle} 32 32)`} />)}
      <circle cx="32" cy="32" r="3.2" fill={light} />
    </g>
    {[23, 29, 35, 41].map((x) => <path key={x} d={`M${x} 0v64`} stroke="#fff6df" strokeWidth=".9" opacity=".92" />)}
  </>
)

/** A blade fresh from the fire. */
const Blade = () => (
  <>
    <path d="M14.5 1.5h19l13 13v19l-13 13h-19l-13-13v-19Z" fill="#241820" stroke="#cfc8c6" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M24 10.5C32 15 36.5 21 35 29.5 33.5 25.5 31.5 24 30 23.5M24 10.5C16 15 11.5 21 13 29.5 14.5 25.5 16.5 24 18 23.5" fill="#ff7a2f" opacity=".85" />
    <path d="M24 5.5l-3.9 5.3V31H24Z" fill="#fbf6ee" />
    <path d="M24 5.5l3.9 5.3V31H24Z" fill="#a39ba4" />
    <path d="M12.5 30.2h23l-2.3 4H14.8Z" fill="#e8b04a" />
    <path d="M22 34.2h4v5.3h-4z" fill="#b27a35" />
    <circle cx="24" cy="41" r="2.5" fill="#e8b04a" />
  </>
)

/** A war drum seen from above, laced to its iron. */
const BladeSleeve = ({ colours: [skin, metal, dark] }: { colours: SleeveColours }) => (
  <>
    <rect width="64" height="64" fill={dark} />
    <circle cx="32" cy="32" r="28.5" fill={metal} />
    <circle cx="32" cy="32" r="28.5" fill="none" stroke="#000" strokeWidth="1.5" opacity=".45" />
    <g className="turns turns-slowly" style={{ transformOrigin: '32px 32px' }}>
      {PETALS.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 32 32)`}>
          <path d="M32 5.5l5.6 7.5h-11.2z" fill="none" stroke="#1a0f12" strokeWidth="1.3" />
          <circle cx="32" cy="6.5" r="1.5" fill="#fff1cf" />
        </g>
      ))}
      <circle cx="32" cy="32" r="19.5" fill={skin} stroke="#1a0f12" strokeWidth="1.6" />
      <g fill="none" stroke="#6d1f16" strokeWidth="2.2" strokeLinecap="round">
        <path d="M32 18.5v27M20.3 25.2l23.4 13.6M43.7 25.2L20.3 38.8" />
        <circle cx="32" cy="32" r="7" fill={skin} />
      </g>
      <circle cx="32" cy="32" r="2.2" fill="#6d1f16" />
    </g>
    <path d="M12 22a22 22 0 0 1 17-12" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".4" />
  </>
)

/** Those that still have to move into a folder of their own. */
export const WAITING: Record<string, Face> = {
  'shadowrun-6e': {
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
    Emblem: Runner,
    sleeve: {
      Art: RunnerSleeve,
      calm: [['#94efd0', '#0f6d5a', '#0c2a28'], ['#f7d780', '#a4530f', '#2a200c'], ['#a6ceff', '#2b4fa8', '#101d38'], ['#d3bcff', '#6a35b0', '#1f1236']],
      fight: ['#ff7960', '#7d1608', '#330d07'],
    },
  },
  'paranoia-perfect': {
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
    Emblem: Screen,
    sleeve: {
      Art: ScreenSleeve,
      calm: [['#ffd23d', '#ff9a3d', '#3f9bf5'], ['#ffd23d', '#fffefa', '#3fc779'], ['#ffd23d', '#8c6cf0', '#ff9a3d'], ['#ffd23d', '#3f9bf5', '#8c6cf0']],
      fight: ['#ffd23d', '#fffefa', '#e0293e'],
    },
  },
  'fifth-edition': {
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
    book: { signs: /\b(d ?(&|n|and) ?d|dungeons?( and| &)? dragons?|donjons|5e|5\.5e?|5th edition|fifth edition|srd|phb|dmg|dungeon master'?s?|player'?s handbook)\b/, common: true },
    Emblem: Seal,
    sleeve: {
      Art: SealSleeve,
      calm: [['#b98243', '#3a2110', '#e6c48c'], ['#8d5a33', '#2a170c', '#d9ae74'], ['#5d7a52', '#1d2a18', '#d8cf9c'], ['#4d6b86', '#17222e', '#d6cfae']],
      fight: ['#a33a28', '#33100a', '#eebf8b'],
    },
  },
  'draw-steel': {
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
    Emblem: Blade,
    sleeve: {
      Art: BladeSleeve,
      calm: [['#e8d3ae', '#b07c2c', '#33202e'], ['#dcc7b0', '#77808f', '#1f2333'], ['#e6d6b4', '#6f8a63', '#1f2b22'], ['#e2cdb8', '#8c5f86', '#2c1a33']],
      fight: ['#f0cfa0', '#c4452b', '#3a100c'],
    },
  },
}
