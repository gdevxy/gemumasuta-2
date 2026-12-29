import { useEffect } from 'react'
import { useFace } from '@/ui'
import { canPaint } from './painting'

/** For pages that are likely to show a map soon: loads what paints it, and lets the graphics chip prepare. */
export const useMapAhead = () => {
  const { maps } = useFace()
  useEffect(() => {
    if (maps === 'drawn' || !canPaint()) return
    void import('./stage/stage').then(({ getReady }) => getReady(), () => undefined)
  }, [maps])
}
