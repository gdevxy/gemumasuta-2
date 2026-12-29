import type { SleeveColours } from '../face'

/** The tunes that are punched into the disc: how far from its middle, and at which angles. */
const TUNES: readonly (readonly [number, readonly number[]])[] = [
  [23.6, [4, 21, 58, 74, 131, 166, 204, 238, 251, 309, 338]],
  [20.4, [12, 47, 96, 118, 152, 187, 226, 283, 324, 350]],
  [17.2, [30, 66, 88, 140, 210, 245, 296, 312]],
  [14, [2, 52, 109, 175, 198, 262, 334]],
  [10.8, [38, 124, 160, 230, 288]],
]

/** The steel disc of a musical box, and the comb that reads it. */
export const Sleeve = ({ colours: [brass, wood, dark] }: { colours: SleeveColours }) => (
  <>
    <rect width="64" height="64" fill={dark} />
    <path d="M3 3h58v58H3z" fill={wood} />
    <path d="M5.2 5.2h53.6v53.6H5.2z" fill="none" stroke={brass} strokeWidth=".6" opacity=".8" />
    <g className="turns turns-slowly" style={{ transformOrigin: '32px 32px' }}>
      <circle cx="32" cy="32" r="26.4" fill={brass} />
      <circle cx="32" cy="32" r="26.4" fill="none" stroke={dark} strokeWidth="1.2" strokeDasharray=".9 1.4" />
      <path d="M32 5.6a26.4 26.4 0 0 1 22.9 13.2L32 32zM32 58.4a26.4 26.4 0 0 1-22.9-13.2L32 32z" fill="#fff6dd" opacity=".22" />
      {TUNES.flatMap(([radius, angles]) => angles.map((angle) => (
        <path key={`${radius} ${angle}`} d={`M32 ${32 - radius}h2.4`} stroke={dark} strokeWidth="1.7" transform={`rotate(${angle} 32 32)`} />
      )))}
      <circle cx="32" cy="32" r="5.6" fill={wood} stroke={dark} strokeWidth="1" />
    </g>
    <circle cx="32" cy="32" r="1.8" fill="#f5e8c8" />
    <path d="M32 4.4h4v25.4h-4z" fill={dark} />
    <path d="M33 8.4h2.6M33 11.6h2.6M33 14.8h2.6M33 18h2.6M33 21.2h2.6" stroke="#f5e8c8" strokeWidth="1" />
  </>
)
