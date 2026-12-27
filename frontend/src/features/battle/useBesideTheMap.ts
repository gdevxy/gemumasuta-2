import { useSyncExternalStore } from 'react'

const BESIDE_THE_MAP = '(min-width: 64rem)'

export const isBesideTheMap = () => window.matchMedia(BESIDE_THE_MAP).matches

const follow = (changed: () => void) => {
  const query = window.matchMedia(BESIDE_THE_MAP)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

/** Whether the turns stand beside the map, or below it as on a phone. */
export const useBesideTheMap = () => useSyncExternalStore(follow, isBesideTheMap)
