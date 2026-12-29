import type { SleeveColours } from '../face'

const PETALS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]

/** A war drum seen from above, laced to its iron. */
export const Sleeve = ({ colours: [skin, metal, dark] }: { colours: SleeveColours }) => (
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
