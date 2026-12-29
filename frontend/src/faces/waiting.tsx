import type { Face, SleeveColours } from './face'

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

const PETALS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]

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
