import type { SleeveColours } from '../face'

const PETALS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]

/** The carved rose of a lute, and its strings. */
export const Sleeve = ({ colours: [wood, dark, light] }: { colours: SleeveColours }) => (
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
