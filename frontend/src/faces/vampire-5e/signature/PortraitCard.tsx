import { useId } from 'react'
import type { PortraitCardProps } from '@/faces'
import { initials } from '@/ui'
import { sitterOf } from './sitter'

const round = (value: number) => value.toFixed(1)

/** A plate somebody poured by hand and lit with one candle for half a minute, in which the sitter did not hold still. */
export const PortraitCard = ({ name }: PortraitCardProps) => {
  const id = useId()
  const { tone: { light, middle, dark }, side, near, tilt, moved, head, face, hair, clothes, scratches } = sitterOf(name)
  const skull = { cx: 50, cy: head.y, rx: head.wide, ry: head.high }
  return (
    <span className="plate" style={{ background: dark }}>
      <svg viewBox="0 0 100 130" preserveAspectRatio="xMidYMin slice" className="plate-picture">
        <defs>
          <radialGradient id={`${id}room`} cx={0.5 + side * 0.26} cy=".32" r=".74">
            <stop offset="0" stopColor={middle} />
            <stop offset=".55" stopColor={dark} />
            <stop offset="1" stopColor="#060403" />
          </radialGradient>
          <radialGradient id={`${id}skin`} cx={0.5 + side * 0.32} cy=".34" r=".8">
            <stop offset="0" stopColor={light} />
            <stop offset=".45" stopColor={middle} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
          <filter id={`${id}moved`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.5 .9" /></filter>
        </defs>
        <path d="M0 0H100V130H0Z" fill={`url(#${id}room)`} />
        <g filter={`url(#${id}moved)`} transform={`translate(50 130) scale(${round(near)}) translate(-50 -130)`}>
          <g transform={`rotate(${round(tilt)} 50 ${round(head.y + head.high)})`}>
            {hair.behind && <path d={hair.behind} fill="#070403" />}
            <path d={`M44 ${round(head.y + head.high - 6)}h12l1 16h-14z`} fill={middle} />
            <ellipse {...skull} fill={`url(#${id}skin)`} />
            <ellipse {...skull} fill={light} opacity=".2" transform={`translate(${round(moved)} .8)`} />
            <path d={face} fill={dark} opacity=".8" />
            <path d={hair.above} fill="#070403" />
          </g>
          <path d={clothes.cloth} fill="#070403" />
          <path d={clothes.linen} fill={light} opacity=".8" />
        </g>
        <path d="M0 0H100V130H0ZM5 7C30 3 66 6 95 4C97 40 94 88 96 126C70 123 30 128 4 125C6 90 3 44 5 7Z" fillRule="evenodd" fill="#050302" opacity=".8" transform={side < 0 ? 'matrix(-1 0 0 1 100 0)' : undefined} />
        {scratches.map(({ from, top, long, lean }, index) => <path key={index} d={`M${round(from)} ${round(top)}l${round(lean)} ${round(long)}`} stroke="#f3e5c4" strokeWidth=".3" opacity=".42" />)}
      </svg>
      <span className="plate-name">{initials(name)}</span>
    </span>
  )
}
