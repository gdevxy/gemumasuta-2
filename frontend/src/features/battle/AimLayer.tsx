import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from 'react'
import type { Battle } from '@/api/contract'
import { SQUARE, drawnPoint, type Spot } from '@/battleground'
import type { Aim } from './aiming'
import type { Aiming } from './useAiming'

const STEPS: Record<string, Spot | undefined> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
}

/** Lies over the whole map while an area is being placed, so that nobody is picked up by accident. */
export const AimLayer = ({ aim, aiming, battle: { map } }: { aim: Aim; aiming: Aiming; battle: Battle }) => {
  const layer = useRef<SVGRectElement>(null)
  const { stop } = aiming
  useEffect(() => layer.current?.focus({ preventScroll: true }), [aim.id, aim.shape])
  useEffect(() => {
    const leave = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) stop() }
    window.addEventListener('keydown', leave)
    return () => window.removeEventListener('keydown', leave)
  }, [stop])

  const pointOf = (event: PointerEvent<SVGRectElement>) => event.currentTarget.ownerSVGElement && drawnPoint(event.currentTarget.ownerSVGElement, event)
  const press = (event: KeyboardEvent) => {
    const step = STEPS[event.key]
    if (!step) return
    aiming.nudge(step)
    event.preventDefault()
  }
  return (
    <rect ref={layer} width={map.width * SQUARE} height={map.height * SQUARE} className="map-aim-layer" data-settled={aim.settled}
      role="button" tabIndex={0} aria-label={`Place the area: ${aim.name}. Arrow keys move or turn it, Escape puts it away.`}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        const point = pointOf(event)
        if (point) aiming.putDown(point)
      }}
      onPointerMove={(event) => {
        const point = pointOf(event)
        if (point) aiming.follow(point, event.buttons > 0)
      }}
      onKeyDown={press} />
  )
}
