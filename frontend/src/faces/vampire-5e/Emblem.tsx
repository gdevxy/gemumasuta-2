const FLAME = 'M24 5.5C25 13 33 17.6 33 27.2 33 33.4 29 37.6 24 37.6S15 33.4 15 27.2C15 17.6 23 13 24 5.5Z'
const DROP = 'M24 20.4c.5 3.5 4 5.4 4 9.6a4 4.2 0 0 1-8 0c0-4.2 3.5-6.1 4-9.6Z'

/** A flame, and a drop where its dark heart would be. */
export const Emblem = () => (
  <>
    <rect x="1" y="1" width="46" height="46" fill="#0d0a08" />
    <path d="M2.5 2.5h43v43h-43z" fill="none" stroke="#e2d2ad" strokeWidth="1.4" />
    <path d="M5.6 5.6h36.8v36.8H5.6z" fill="none" stroke="#e2d2ad" strokeWidth=".6" opacity=".7" />
    <path d={FLAME} fill="#f1e4c4" />
    <path d={DROP} fill="#a3161a" />
    <path d="M24 34.5V42.4M18.5 42.4h11" stroke="#0d0a08" strokeWidth="1.6" fill="none" />
    <path d="M24 38.6v3.8" stroke="#f1e4c4" strokeWidth="1.6" />
  </>
)
