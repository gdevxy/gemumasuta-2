import type { Face, SleeveColours } from './face'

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
