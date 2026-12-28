import type { ReactNode } from 'react'
import type { GameKey, Track } from '@/api/contract'
import { classes, pick, useGameFace } from '@/ui'
import './music.css'

type Colours = readonly [string, string, string]
type Art = (colours: Colours) => ReactNode

const TEETH = [0, 60, 120, 180, 240, 300]

const Reel = ({ x, y, colour }: { x: number; y: number; colour: string }) => (
  <g className="turns" style={{ transformOrigin: `${x}px ${y}px` }}>
    <circle cx={x} cy={y} r="6.4" fill="#e9efe9" />
    <circle cx={x} cy={y} r="3.4" fill="#0a1110" />
    {TEETH.map((angle) => <rect key={angle} x={x - 0.8} y={y - 5.6} width="1.6" height="2.8" fill={colour} transform={`rotate(${angle} ${x} ${y})`} />)}
  </g>
)

/** A tape somebody copied for somebody. */
const tape: Art = ([label, stripe, night]) => (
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

/** Approved for the enjoyment of everyone. */
const record: Art = ([sun, ring, sky]) => (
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

const PETALS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]

/** The carved rose of a lute, and its strings. */
const lute: Art = ([wood, dark, light]) => (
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

/** A war drum seen from above, laced to its iron. */
const drum: Art = ([skin, metal, dark]) => (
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

const LOOKS: Record<GameKey, { art: Art; calm: readonly [Colours, ...Colours[]]; fight: Colours }> = {
  'shadowrun-6e': { art: tape, calm: [['#94efd0', '#0f6d5a', '#0c2a28'], ['#f7d780', '#a4530f', '#2a200c'], ['#a6ceff', '#2b4fa8', '#101d38'], ['#d3bcff', '#6a35b0', '#1f1236']], fight: ['#ff7960', '#7d1608', '#330d07'] },
  'paranoia-perfect': { art: record, calm: [['#ffd23d', '#ff9a3d', '#3f9bf5'], ['#ffd23d', '#fffefa', '#3fc779'], ['#ffd23d', '#8c6cf0', '#ff9a3d'], ['#ffd23d', '#3f9bf5', '#8c6cf0']], fight: ['#ffd23d', '#fffefa', '#e0293e'] },
  'fifth-edition': { art: lute, calm: [['#b98243', '#3a2110', '#e6c48c'], ['#8d5a33', '#2a170c', '#d9ae74'], ['#5d7a52', '#1d2a18', '#d8cf9c'], ['#4d6b86', '#17222e', '#d6cfae']], fight: ['#a33a28', '#33100a', '#eebf8b'] },
  'draw-steel': { art: drum, calm: [['#e8d3ae', '#b07c2c', '#33202e'], ['#dcc7b0', '#77808f', '#1f2333'], ['#e6d6b4', '#6f8a63', '#1f2b22'], ['#e2cdb8', '#8c5f86', '#2c1a33']], fight: ['#f0cfa0', '#c4452b', '#3a100c'] },
}

/** Every piece has a face of its own, and keeps it. */
export const Sleeve = ({ track, turning = false, className = 'size-16' }: { track: Pick<Track, 'title' | 'during'>; turning?: boolean; className?: string }) => {
  const { art, calm, fight } = LOOKS[useGameFace()]
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" data-turning={turning || undefined} className={classes('sleeve shrink-0 rounded-[min(var(--round-panel),12px)]', className)}>
      {art(track.during === 'FIGHT' ? fight : pick(calm, track.title))}
    </svg>
  )
}
