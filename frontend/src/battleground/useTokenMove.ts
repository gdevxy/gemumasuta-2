import { useCallback, useEffect, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import type { BattleMap, Id } from '@/api/contract'
import { SQUARE, centreOf, insideMap, squareAt, type Spot, type Standing } from './geometry'

/** A token picked up and not yet put down. `drawnAt` follows the finger, `to` is the square it would land on. */
export interface HeldToken { id: Id; space: number; from: Spot; to: Spot; drawnAt: Spot; dragging: boolean }

interface Placed extends Standing { id: Id }

interface Options {
  map: BattleMap
  svg: RefObject<SVGSVGElement | null>
  onSelect?: (id: Id) => void
  onMove?: (id: Id, to: Spot) => void
}

const STEPS: Record<string, Spot> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
}

export const drawnPoint = (svg: SVGSVGElement, event: { clientX: number; clientY: number }): Spot => {
  const frame = svg.getBoundingClientRect()
  const scale = svg.viewBox.baseVal.width / frame.width
  return { x: (event.clientX - frame.left) * scale, y: (event.clientY - frame.top) * scale }
}

const sameSquare = (a: Spot, b: Spot) => a.x === b.x && a.y === b.y

const squareOf = ({ x, y }: Spot): Spot => ({ x, y })

export const useTokenMove = ({ map, svg, onSelect, onMove }: Options) => {
  const [held, setHeld] = useState<HeldToken | null>(null)

  const putDown = useCallback(() => {
    if (held && !sameSquare(held.from, held.to)) onMove?.(held.id, held.to)
    setHeld(null)
  }, [held, onMove])

  const putBack = useCallback(() => setHeld(null), [])

  useEffect(() => {
    if (!held?.dragging) return
    const giveUp = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') setHeld(null) }
    window.addEventListener('keydown', giveUp)
    return () => window.removeEventListener('keydown', giveUp)
  }, [held?.dragging])

  useEffect(() => {
    const drawing = svg.current
    if (!drawing || !onMove) return
    const keepPageStill = (event: TouchEvent) => {
      if ((event.target as Element).closest('[data-token]')) event.preventDefault()
    }
    drawing.addEventListener('touchstart', keepPageStill, { passive: false })
    return () => drawing.removeEventListener('touchstart', keepPageStill)
  }, [svg, onMove])

  const handlersFor = (token: Placed) => ({
    onPointerDown: (event: PointerEvent<SVGGElement>) => {
      if (event.button !== 0) return
      onSelect?.(token.id)
      if (!onMove) return
      event.currentTarget.setPointerCapture(event.pointerId)
      setHeld({ id: token.id, space: token.space ?? 1, from: squareOf(token), to: squareOf(token), drawnAt: centreOf(token), dragging: true })
    },
    onPointerMove: (event: PointerEvent<SVGGElement>) => {
      if (!svg.current || !held?.dragging || held.id !== token.id) return
      const point = drawnPoint(svg.current, event)
      const to = squareAt(map, point, token.space)
      const drawnAt = {
        x: Math.max(0, Math.min(map.width * SQUARE, point.x)),
        y: Math.max(0, Math.min(map.height * SQUARE, point.y)),
      }
      setHeld({ ...held, to, drawnAt })
    },
    onPointerUp: () => { if (held?.dragging) putDown() },
    onPointerCancel: putBack,
    onClick: () => onSelect?.(token.id),
    onBlur: () => { if (held && !held.dragging) putDown() },
    onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
      const step = STEPS[event.key]
      if (step && onMove) {
        event.preventDefault()
        const from = held?.id === token.id ? held : { from: squareOf(token), to: squareOf(token) }
        const to = insideMap(map, { x: from.to.x + step.x, y: from.to.y + step.y, space: token.space })
        onSelect?.(token.id)
        setHeld({ id: token.id, space: token.space ?? 1, from: from.from, to, drawnAt: centreOf({ ...to, space: token.space }), dragging: false })
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        if (held) putDown()
        else onSelect?.(token.id)
      } else if (event.key === 'Escape' && held) {
        event.stopPropagation()
        putBack()
      }
    },
  })

  return { held, handlersFor }
}
