import type { Id } from '@/api/contract'
import { forgetWhatWasOnItsWay } from '@/features/books/sending/onTheirWay'

/**
 * Whose things this browser and this tab keep. The browser loses its note when somebody signs out,
 * so a tab that still has one knows that it missed something.
 */
const BELONGS_TO = 'belongs-to'

const attempt = <T,>(work: () => T, otherwise: T): T => {
  try {
    return work()
  } catch {
    return otherwise
  }
}

const ownerOfBrowser = () => attempt(() => localStorage.getItem(BELONGS_TO) || null, null)
const ownerOfTab = () => attempt(() => sessionStorage.getItem(BELONGS_TO) || null, null)

let guest: Id | null = null

const clearTab = () => {
  guest = null
  attempt(() => sessionStorage.clear(), undefined)
}
const clearBrowser = () => attempt(() => localStorage.clear(), undefined)

/** Nobody who uses this browser next should find what somebody else was working on. */
export async function forgetInThisBrowser() {
  const books = forgetWhatWasOnItsWay()
  clearTab()
  clearBrowser()
  await books
}

/** For whoever left in another tab. What the browser keeps may belong to somebody else by now, and then it stays. */
export function forgetInThisTab() {
  clearTab()
  if (ownerOfBrowser() === null) clearBrowser()
}

const missedSomething = () => ownerOfTab() !== null && ownerOfTab() !== ownerOfBrowser()

/** For a tab that was asleep or closed while its owner left. */
export function catchUp() {
  if (missedSomething()) forgetInThisTab()
}

/** Tells when somebody signed out in another tab, or somebody else signed in there. Only then everything is forgotten at once, which has no key. */
export function watchOtherTabs(onLeft: () => void) {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === null || (key === BELONGS_TO && missedSomething())) onLeft()
  }
  const onReturn = ({ persisted }: PageTransitionEvent) => {
    if (persisted && missedSomething()) onLeft()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', onReturn)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', onReturn)
  }
}

const listeners = new Set<() => void>()

export const whoHasRoom = () => guest

export const watchRoom = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Clears away what somebody else left without signing out. An older backend does not say who it is, and then everything stays. */
export function makeRoomFor(id: Id) {
  const before = ownerOfBrowser()
  if (id && before && before !== id) void forgetInThisBrowser()
  catchUp()
  attempt(() => {
    localStorage.setItem(BELONGS_TO, id)
    sessionStorage.setItem(BELONGS_TO, id)
  }, undefined)
  guest = id
  listeners.forEach((listener) => listener())
}
