import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef } from 'react'
import { keepPlace } from '@/api/books'
import type { Id } from '@/api/contract'

const STAYED = 2_000
/** Whoever only looks something up does not lose the place where they were reading, unless they read on from there. */
const READS_ON = 3

export function useKeptPlace(bookId: Id, onlyLooking: boolean) {
  const client = useQueryClient()
  const state = useRef({ looking: onlyLooking, turned: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined, page: null as number | null })

  const keep = useCallback(() => {
    const { page } = state.current
    clearTimeout(state.current.timer)
    state.current.page = null
    if (page !== null) keepPlace(client, bookId, page)
  }, [client, bookId])

  useEffect(() => {
    window.addEventListener('pagehide', keep)
    return () => {
      window.removeEventListener('pagehide', keep)
      keep()
    }
  }, [keep])

  return {
    look: useCallback(() => {
      keep()
      Object.assign(state.current, { looking: true, turned: 0 })
    }, [keep]),
    read: useCallback((page: number) => {
      const now = state.current
      now.turned += 1
      if (now.looking && now.turned < READS_ON) return
      now.looking = false
      now.page = page
      clearTimeout(now.timer)
      now.timer = setTimeout(keep, STAYED)
    }, [keep]),
  }
}
