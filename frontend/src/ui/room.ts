import { useSyncExternalStore } from 'react'

/** The same steps as in styles/index.css, in rem. */
const STEPS = { sm: 40, md: 48, lg: 64, wide: 74, xl: 80 }

const REM = 16

/** What a story has to itself when `taken` pixels of the screen belong to something beside it. For `data-room`. */
export const roomFor = (width: number) => Object.entries(STEPS).filter(([, rem]) => width >= rem * REM).map(([name]) => name).join(' ')

const listeners = new Set<() => void>()
let taken = 0

export function takeRoom(width: number) {
  if (width === taken) return
  taken = width
  document.documentElement.style.setProperty('--beside', `${width}px`)
  listeners.forEach((listener) => listener())
}

const follow = (changed: () => void) => {
  listeners.add(changed)
  window.addEventListener('resize', changed)
  return () => {
    listeners.delete(changed)
    window.removeEventListener('resize', changed)
  }
}

/** How wide the screen is, now and after it was turned or resized. */
export const useScreenWidth = () => useSyncExternalStore(follow, () => window.innerWidth)

export const hasRoom = (step: keyof typeof STEPS) => window.innerWidth - taken >= STEPS[step] * REM

/** Whether a story has this much room, for what styles alone can't decide. */
export const useRoom = (step: keyof typeof STEPS) => useSyncExternalStore(follow, () => hasRoom(step))
