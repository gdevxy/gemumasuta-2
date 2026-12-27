import { useEffect, useState } from 'react'
import { isAbort } from '@/api/client'
import type { Book } from '@/api/contract'
import type { OpenBook } from './pdf'

interface State { bookId: string; attempt: number; open: OpenBook | null; error: unknown; waiting: boolean }

/** The program that shows pages is large, so it arrives with the first page that is opened. */
export function useOpenBook({ id, size }: Pick<Book, 'id' | 'size'>) {
  const [attempt, setAttempt] = useState(0)
  const fresh: State = { bookId: id, attempt, open: null, error: null, waiting: false }
  const [state, setState] = useState(fresh)
  const current = state.bookId === id && state.attempt === attempt ? state : fresh

  useEffect(() => {
    const stop = new AbortController()
    const tell = (patch: Partial<State>) => {
      if (!stop.signal.aborted) setState((now) => ({ ...(now.bookId === id && now.attempt === attempt ? now : { bookId: id, attempt, open: null, error: null, waiting: false }), ...patch }))
    }
    import('./pdf')
      .then(({ openPdf }) => openPdf(id, size, { onWaiting: (waiting) => tell({ waiting }), onLost: (error) => tell({ error }) }, stop.signal))
      .then((open) => tell({ open }), (error: unknown) => { if (!isAbort(error)) tell({ error }) })
    return () => stop.abort()
  }, [id, size, attempt])

  return { ...current, retry: () => setAttempt(attempt + 1) }
}
