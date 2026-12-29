import type { SleeveColours } from '../face'

const TEETH = [0, 60, 120, 180, 240, 300]

const Reel = ({ x, y, colour }: { x: number; y: number; colour: string }) => (
  <g className="turns" style={{ transformOrigin: `${x}px ${y}px` }}>
    <circle cx={x} cy={y} r="6.4" fill="#e9efe9" />
    <circle cx={x} cy={y} r="3.4" fill="#0a1110" />
    {TEETH.map((angle) => <rect key={angle} x={x - 0.8} y={y - 5.6} width="1.6" height="2.8" fill={colour} transform={`rotate(${angle} ${x} ${y})`} />)}
  </g>
)

/** A tape somebody copied for somebody. */
export const Sleeve = ({ colours: [label, stripe, night] }: { colours: SleeveColours }) => (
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
