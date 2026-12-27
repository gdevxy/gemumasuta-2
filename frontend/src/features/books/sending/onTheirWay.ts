const KEY = 'books-on-their-way'

const listeners = new Set<() => void>()

/** Small enough for the first page, so that sending goes on after a reload without loading everything that sends. */
export const areOnTheirWay = () => {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return false
  }
}

export function setOnTheirWay(on: boolean) {
  if (on === areOnTheirWay()) return
  try {
    if (on) localStorage.setItem(KEY, 'yes')
    else localStorage.removeItem(KEY)
  } catch {
    return
  }
  listeners.forEach((listener) => listener())
}

export const watchOnTheirWay = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Nobody who uses this browser next should find somebody else's books in it. */
export async function forgetWhatWasOnItsWay() {
  setOnTheirWay(false)
  const { stopSending } = await import('./index')
  await stopSending()
}
