import { useEffect, useRef } from 'react'

/** Whoever adds an entry to a list wants to write it, so the first field of the last entry gets the focus. The second is called right before adding. */
export function useFocusAdded<List extends HTMLElement>(count: number) {
  const list = useRef<List>(null)
  const before = useRef<number | null>(null)
  useEffect(() => {
    if (before.current === null || count <= before.current) return
    before.current = null
    const entries = list.current?.querySelectorAll<HTMLElement>(':scope > [data-entry]')
    entries?.[entries.length - 1]?.querySelector('textarea')?.focus()
  }, [count])
  const expectOne = () => {
    before.current = count
  }
  return [list, expectOne] as const
}
