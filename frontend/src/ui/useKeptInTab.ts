import { useEffect, useState } from 'react'

const read = <Value,>(key: string, initial: Value): Value => {
  try {
    const stored = sessionStorage.getItem(key)
    return stored === null ? initial : (JSON.parse(stored) as Value)
  } catch {
    return initial
  }
}

/** For something that was decided about, by a screen that goes away at the same moment. */
export function forgetInTab(key: string) {
  try {
    sessionStorage.removeItem(key)
  } catch {
    return
  }
}

/** Survives a reload and a look at another screen, for words that nobody has decided about yet. */
export const useKeptInTab = <Value,>(key: string, initial: Value) => {
  const [value, setValue] = useState(() => read(key, initial))
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      return
    }
  }, [key, value])
  return [value, setValue] as const
}
