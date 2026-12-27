import { useCallback } from 'react'
import { useToast } from '@/ui'
import { useArrivals, useSending } from './index'

/** Goes on sending on every page, and says when a book is there. */
export default function Arrivals() {
  const toast = useToast()
  useSending()
  useArrivals(useCallback((title: string) => toast(`${title} is on your shelf`), [toast]))
  return null
}
