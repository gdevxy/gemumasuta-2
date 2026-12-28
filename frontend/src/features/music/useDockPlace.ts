import { type RefObject, useLayoutEffect, useSyncExternalStore } from 'react'
import { useRoom } from '@/ui/room'

const LOW = '(height < 560px)'
const GAP = 16

const follow = (changed: () => void) => {
  const low = window.matchMedia?.(LOW)
  low?.addEventListener('change', changed)
  return () => low?.removeEventListener('change', changed)
}
const isLow = () => window.matchMedia?.(LOW).matches ?? false

export type DockPlace = 'corner' | 'bar' | 'page'

/** Beside the reading where there is room for it, below it on small screens, and at the end of the page on very low ones. */
export function useDockPlace(): DockPlace {
  const low = useSyncExternalStore(follow, isLow)
  const hasCorner = useRoom('lg')
  return low ? 'page' : hasCorner ? 'corner' : 'bar'
}

/** Whatever else sticks to the edges of the screen keeps clear of the dock. */
export function useOwnRoom(dock: RefObject<HTMLElement | null>, place: DockPlace) {
  useLayoutEffect(() => {
    const element = dock.current
    if (!element || place === 'page') return
    const { style } = document.documentElement
    const measure = () => {
      const { offsetHeight: height, offsetWidth: width } = element
      const inCorner = place === 'corner'
      style.setProperty('--music-bar', `${inCorner ? 0 : height}px`)
      style.setProperty('--music-corner', `${inCorner ? height + GAP : 0}px`)
      style.setProperty('--music-aside', `${inCorner ? width + GAP : 0}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
      for (const name of ['--music-bar', '--music-corner', '--music-aside']) style.removeProperty(name)
    }
  }, [dock, place])
}
