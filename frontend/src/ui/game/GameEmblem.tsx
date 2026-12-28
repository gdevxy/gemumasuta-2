import type { ReactNode } from 'react'
import type { GameKey } from '@/api/contract'
import { classes } from '../classes'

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

const EMBLEMS: Record<GameKey, ReactNode> = {
  'shadowrun-6e': <Runner />,
  'paranoia-perfect': <Screen />,
  'fifth-edition': <Seal />,
  'draw-steel': <Blade />,
}

/** Our own sign for a game. It brings its ground with it, so that it can stand on any picture. */
export const GameEmblem = ({ game, className }: { game: GameKey; className?: string }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" data-emblem={game} className={classes('shrink-0', className)}>
    {EMBLEMS[game]}
  </svg>
)
