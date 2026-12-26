import { useCallback, useEffect, useRef } from 'react'
import { scrollMotion } from '@/features/play/motion'

const BESIDE_THE_MAP = '(min-width: 64rem)'

const bringUp = (side: HTMLElement, part: HTMLElement) => {
  if (window.matchMedia(BESIDE_THE_MAP).matches) {
    side.scrollTo({ top: side.scrollTop + part.getBoundingClientRect().top - side.getBoundingClientRect().top, behavior: scrollMotion() })
  } else part.scrollIntoView({ block: 'start', behavior: scrollMotion() })
}

/**
 * Turns and details share one column, which is longer than the screen.
 * Beside the map it follows whoever is chosen. Below the map it stays, because the next touch may be a move.
 */
export const useSidePanel = (chosenId: string | null) => {
  const side = useRef<HTMLElement>(null)
  const turns = useRef<HTMLDivElement>(null)
  const details = useRef<HTMLDivElement>(null)
  const showTurns = useCallback(() => { if (side.current && turns.current) bringUp(side.current, turns.current) }, [])
  const showDetails = useCallback(() => { if (side.current && details.current) bringUp(side.current, details.current) }, [])
  useEffect(() => {
    if (chosenId && window.matchMedia(BESIDE_THE_MAP).matches) showDetails()
  }, [chosenId, showDetails])
  return { side, turns, details, showTurns, showDetails }
}
