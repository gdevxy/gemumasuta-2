import { useEffect } from 'react'

/** Nobody touches a television, so it would fall asleep in the middle of the fight. */
export const useAwakeScreen = () => {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let left = false
    const stayAwake = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      const granted = await navigator.wakeLock.request('screen').catch(() => undefined)
      if (left) await granted?.release()
      else lock = granted
    }
    void stayAwake()
    document.addEventListener('visibilitychange', stayAwake)
    return () => {
      left = true
      document.removeEventListener('visibilitychange', stayAwake)
      void lock?.release()
    }
  }, [])
}
