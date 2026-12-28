import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { Saver, type SaverOptions, type SaverState, type SaveStatus } from './Saver'

export interface AnySaver {
  readonly name: string
  getState: () => { status: SaveStatus; error: unknown }
  subscribe: (listener: () => void) => () => void
  flush: () => Promise<void>
  keepMine: () => void
  takeNewest: () => () => void
  discard: () => void
  isSafeToLeave: () => boolean
}

/** Every resource edited since the page was opened, so that leaving a screen never leaves words behind. */
export class SaverRegistry {
  private readonly savers = new Map<string, AnySaver>()
  private readonly listeners = new Set<() => void>()
  private list: AnySaver[] = []

  obtain<T extends object>(key: string, server: T, options: SaverOptions<T>): Saver<T> {
    const known = this.savers.get(key)
    if (known) return known as unknown as Saver<T>
    const saver = new Saver(server, options)
    this.savers.set(key, saver)
    saver.subscribe(() => this.announce())
    return saver
  }

  readonly flush = async () => {
    await Promise.all([...this.savers.values()].map((saver) => saver.flush()))
  }

  /** Whatever could still not be saved is given up. */
  readonly forget = () => {
    this.savers.forEach((saver) => saver.discard())
    this.savers.clear()
    this.announce()
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  readonly unsaved = () => this.list

  hasUnsafeWork() {
    return this.list.some((saver) => !saver.isSafeToLeave())
  }

  private announce() {
    this.list = [...this.savers.values()].filter((saver) => saver.getState().status !== 'saved')
    this.listeners.forEach((listener) => listener())
  }
}

const SaversContext = createContext<SaverRegistry | null>(null)

export function useSavers(): SaverRegistry {
  const registry = useContext(SaversContext)
  if (!registry) throw new Error('useSavers needs a SavingProvider')
  return registry
}

export function SavingProvider({ children }: { children: ReactNode }) {
  const [registry] = useState(() => new SaverRegistry())

  useEffect(() => {
    const flush = () => void registry.flush()
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    const warn = (event: BeforeUnloadEvent) => {
      if (registry.hasUnsafeWork()) event.preventDefault()
      flush()
    }
    window.addEventListener('pagehide', flush)
    window.addEventListener('online', flush)
    window.addEventListener('beforeunload', warn)
    document.addEventListener('visibilitychange', flushWhenHidden)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('online', flush)
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('visibilitychange', flushWhenHidden)
    }
  }, [registry])

  return <SaversContext value={registry}>{children}</SaversContext>
}

export interface Editor<T extends object> extends SaverState<T> {
  /** Shows the change at once and saves it after a pause in typing. */
  change: Saver<T>['change']
  flush: () => Promise<void>
}

/** Edits a resource that saves itself. `key` names the resource across screens. */
export function useEditor<T extends object>(key: string, server: T, options: SaverOptions<T>): Editor<T> {
  const saver = useSavers().obtain(key, server, options)
  const state = useSyncExternalStore(saver.subscribe, saver.getState)

  useLayoutEffect(() => {
    saver.configure(options)
    saver.adopt(server)
  })
  useEffect(() => () => void saver.flush(), [saver])

  return { ...state, change: saver.change, flush: saver.flush }
}
