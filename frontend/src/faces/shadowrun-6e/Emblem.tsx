const HOOD = 'M24 6.5C16 8.5 13 15 13 22c0 3-1 5-3.4 7.4C7.5 31.6 6.6 35 6.5 41h35c-.1-6-1-9.4-3.1-11.6C36 27 35 25 35 22c0-7-3-13.5-11-15.5Z'
const FACE = 'M24 13.6c-4.4 1.7-6.4 5.4-6.4 9.8 0 4.2 2.3 7.4 6.4 9.4 4.1-2 6.4-5.2 6.4-9.4 0-4.4-2-8.1-6.4-9.8Z'
const VISOR = 'M17.4 22l6.6 2.4 6.6-2.4'

/** Somebody under a hood, bent from two tubes of neon. */
export const Emblem = () => (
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
