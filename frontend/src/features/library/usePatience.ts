import { useEffect, useState } from 'react'

const PATIENCE = 600

/** What takes longer counts as late until the page is opened again, so that nothing jumps away from under a finger. */
export function usePatience(isPending: boolean): 'waiting' | 'rewarded' | 'late' {
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (!isPending) return
    const patience = setTimeout(() => setLate(true), PATIENCE)
    return () => clearTimeout(patience)
  }, [isPending])
  if (late) return 'late'
  return isPending ? 'waiting' : 'rewarded'
}
