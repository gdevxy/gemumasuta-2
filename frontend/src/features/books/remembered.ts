/** Small habits of this browser. Where it keeps nothing, they are simply forgotten. */
export function recall<T>(key: string, otherwise: T): T {
  try {
    const kept = localStorage.getItem(key)
    return kept === null ? otherwise : (JSON.parse(kept) as T)
  } catch {
    return otherwise
  }
}

export function remember(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return
  }
}

export const LOOKED_UP = 'looked-up-'

/** What somebody looked for is nobody else's business, on a computer that is shared. */
export function forgetWhatWasLookedUp() {
  try {
    Object.keys(localStorage).filter((key) => key.startsWith(LOOKED_UP)).forEach((key) => localStorage.removeItem(key))
  } catch {
    return
  }
}
