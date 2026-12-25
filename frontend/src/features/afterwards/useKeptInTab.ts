import { useEffect, useState } from 'react'

const read = <Value,>(key: string, initial: Value): Value => {
  try {
    const stored = sessionStorage.getItem(key)
    return stored === null ? initial : (JSON.parse(stored) as Value)
  } catch {
    return initial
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
