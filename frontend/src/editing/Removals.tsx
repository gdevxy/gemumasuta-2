import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { explain } from '@/api/client'
import type { Id } from '@/api/contract'
import { useToast } from '@/ui'

interface Removal {
  id: Id
  /** Shown next to Undo. */
  message: string
  /** Really removes it, once undoing is no longer possible. */
  commit: () => Promise<unknown>
}

interface Removals {
  remove: (removal: Removal) => void
  isRemoved: (id: Id) => boolean
}

const RemovalContext = createContext<Removals | null>(null)

export function useRemoval(): Removals {
  const removals = useContext(RemovalContext)
  if (!removals) throw new Error('useRemoval needs a RemovalProvider')
  return removals
}

/** Hides what was removed at once, and tells the server only when the GM did not take it back. */
export function RemovalProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [hidden, setHidden] = useState<ReadonlySet<Id>>(new Set())

  const remove = useCallback(
    ({ id, message, commit }: Removal) => {
      const restore = () => setHidden((ids) => new Set([...ids].filter((other) => other !== id)))
      const settled = () =>
        commit().catch((error: unknown) => {
          restore()
          toast(explain(error))
        })
      setHidden((ids) => new Set([...ids, id]))
      toast(message, { undo: restore, settled: () => void settled() })
    },
    [toast],
  )

  const removals = useMemo(() => ({ remove, isRemoved: (id: Id) => hidden.has(id) }), [remove, hidden])
  return <RemovalContext value={removals}>{children}</RemovalContext>
}
