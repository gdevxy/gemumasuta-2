import { useId } from 'react'
import type { PortraitCardProps } from '@/faces'
import { initials } from '@/ui'
import { type Exposure, sitterOf } from './sitter'

const round = (value: number) => value.toFixed(1)

/** How far into the face the light comes, from its edge. */
const REACH: Record<Exposure, number> = { CHEEK: 0.78, TURNED: 0.42, MOVED: 0.85, LOST: 0.6, HAND: 0.6 }

/** Letters that need more room than two others. */
const WIDE = /[MW]|.{3}/u

/** A plate that was poured by hand and lit by one candle for minutes. Whoever sat for it has mostly left the picture. */
export const PortraitCard = ({ name }: PortraitCardProps) => {
  const id = useId()
  const { tone: { light, middle, dark }, exposure, side, head, tilt, near, light: falls, skull, seen, shoulders, collar, hand, seed, blemish, scratch } = sitterOf(name)
  const lit = 0.5 + side * 0.46
  const letters = initials(name)
  return (
    <span className="plate" style={{ background: dark }}>
      <svg viewBox="0 0 100 130" preserveAspectRatio="xMidYMin slice" className="plate-picture">
        <defs>
          <radialGradient id={`${id}room`} cx={0.5 + side * 0.34} cy=".3" r=".62">
            <stop offset="0" stopColor={middle} stopOpacity=".85" />
            <stop offset=".6" stopColor={middle} stopOpacity=".22" />
            <stop offset="1" stopColor={middle} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}skin`} cx={lit} cy={falls.high.toFixed(2)} r={(REACH[exposure] * falls.reach).toFixed(2)}>
            <stop offset="0" stopColor={light} />
            <stop offset=".45" stopColor={light} stopOpacity=".62" />
            <stop offset="1" stopColor={middle} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}hand`} x1={side > 0 ? 0 : 1} x2={side > 0 ? 1 : 0} y1="0" y2=".6">
            <stop offset=".1" stopColor={light} stopOpacity=".95" />
            <stop offset=".75" stopColor={middle} stopOpacity=".5" />
            <stop offset="1" stopColor={dark} stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${id}bloom`}>
            <stop offset="0" stopColor={light} stopOpacity=".85" />
            <stop offset=".5" stopColor={light} stopOpacity=".4" />
            <stop offset="1" stopColor={middle} stopOpacity="0" />
          </radialGradient>
          <filter id={`${id}long`} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={exposure === 'MOVED' ? '3.4 1.5' : '1.9 1.7'} /></filter>
          <filter id={`${id}still`} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation=".9" /></filter>
          <filter id={`${id}grain`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="1.7" numOctaves="2" seed={seed} />
            <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .36  .9 .9 0 0 -.72" />
          </filter>
        </defs>
        <path d="M0 0H100V130H0Z" fill={`url(#${id}room)`} />
        <g filter={`url(#${id}long)`} transform={`translate(${round(head.x)} ${round(head.y)}) scale(${round(near)}) translate(${round(-head.x)} ${round(-head.y)})`}>
          <path d={shoulders} fill="#070504" opacity=".92" />
          {seen.map(({ by, strength }) => (
            <g key={by} opacity={strength} transform={`translate(${round(head.x + by)} ${round(head.y)}) rotate(${round(tilt)})`}>
              <path d={skull} fill={dark} opacity=".5" />
              <path d={skull} fill={`url(#${id}skin)`} />
              {exposure !== 'TURNED' && <ellipse cx={round(side * head.wide * 0.3)} cy="-3" rx="4.4" ry="2.4" fill={dark} opacity=".4" />}
            </g>
          ))}
          {exposure === 'LOST' && <ellipse cx={round(head.x)} cy={round(head.y)} rx={round(head.wide * 1.5)} ry={round(head.high * 1.9)} fill={`url(#${id}bloom)`} opacity=".55" />}
          {exposure !== 'HAND' && <path d={collar} fill="none" stroke={light} strokeWidth="1.5" opacity=".42" />}
        </g>
        {/* Hands lie still for minutes, faces do not. */}
        {exposure === 'HAND' && (
          <g filter={`url(#${id}still)`} opacity=".62">
            <path d={hand.back} fill={`url(#${id}hand)`} />
            <path d={hand.fingers} fill="none" stroke={light} strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}
        <circle cx={round(blemish.x)} cy={round(blemish.y)} r={round(blemish.size)} fill={`url(#${id}bloom)`} opacity=".16" />
        <path d={`M${round(scratch.from)} ${round(scratch.top)}l${round(scratch.lean)} ${round(scratch.long)}`} stroke="#f3e5c4" strokeWidth=".22" opacity=".35" />
        <path d="M0 0H100V130H0Z" filter={`url(#${id}grain)`} opacity=".26" />
        <path d="M0 0H100V130H0ZM5 7C30 3 66 6 95 4C97 40 94 88 96 126C70 123 30 128 4 125C6 90 3 44 5 7Z" fillRule="evenodd" fill="#050302" opacity=".8" transform={side < 0 ? 'matrix(-1 0 0 1 100 0)' : undefined} />
      </svg>
      <span className="plate-name" data-wide={WIDE.test(letters) || undefined}>{letters}</span>
    </span>
  )
}
