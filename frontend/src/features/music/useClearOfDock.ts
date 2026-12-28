import { type RefObject, useContext, useLayoutEffect } from 'react'
import { MusicContext } from './atHand'

const GAP = 12
const LEAST = 160

/** Ends what stands beside the reading above the dock, also before the page was scrolled to where it sticks. */
export function useClearOfDock(beside: RefObject<HTMLElement | null>) {
  const plays = Boolean(useContext(MusicContext)?.playing)
  useLayoutEffect(() => {
    const element = beside.current
    if (!element || !plays) return
    const fit = () => {
      const corner = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--music-corner')) || 0
      const isBeside = corner > 0 && getComputedStyle(element).position === 'sticky'
      const height = Math.max(LEAST, window.innerHeight - corner - GAP - element.getBoundingClientRect().top)
      element.style.setProperty('max-height', isBeside ? `${height}px` : null)
    }
    fit()
    const dock = new MutationObserver(fit)
    dock.observe(document.documentElement, { attributeFilter: ['style'] })
    const around = new ResizeObserver(fit)
    around.observe(document.body)
    window.addEventListener('scroll', fit, { passive: true })
    window.addEventListener('resize', fit)
    return () => {
      dock.disconnect()
      around.disconnect()
      window.removeEventListener('scroll', fit)
      window.removeEventListener('resize', fit)
      element.style.removeProperty('max-height')
    }
  })
}
