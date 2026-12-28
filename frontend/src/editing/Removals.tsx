import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react'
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
  /** Removes at once whatever could still be taken back. */
  finish: () => Promise<void>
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
  const pending = useRef(new Map<Id, () => Promise<void>>())

  const remove = useCallback(
    ({ id, message, commit }: Removal) => {
      const restore = () => {
        pending.current.delete(id)
        setHidden((ids) => new Set([...ids].filter((other) => other !== id)))
      }
      const settle = async () => {
        if (!pending.current.delete(id)) return
        await commit().catch((error: unknown) => {
          restore()
          toast(explain(error))
        })
      }
      pending.current.set(id, settle)
      setHidden((ids) => new Set([...ids, id]))
      toast(message, { undo: restore, settled: () => void settle() })
    },
    [toast],
  )
  const finish = useCallback(async () => {
    await Promise.all([...pending.current.values()].map((settle) => settle()))
  }, [])

  const removals = useMemo(() => ({ remove, finish, isRemoved: (id: Id) => hidden.has(id) }), [remove, finish, hidden])
  return <RemovalContext value={removals}>{children}</RemovalContext>
}
