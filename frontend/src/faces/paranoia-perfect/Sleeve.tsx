import type { SleeveColours } from '../face'

/** Approved for the enjoyment of everyone. */
export const Sleeve = ({ colours: [sun, ring, sky] }: { colours: SleeveColours }) => (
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
