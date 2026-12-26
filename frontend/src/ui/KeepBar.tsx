import { type ReactNode, useLayoutEffect, useRef } from 'react'

const GAP = 8

/** The buttons that decide, always at the bottom of the screen. Messages stay clear of it, however tall it is. */
export function KeepBar({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = bar.current
    if (!element) return
    const { style } = document.documentElement
    const observer = new ResizeObserver(() => style.setProperty('--toast-bottom', `${element.offsetHeight + GAP}px`))
    observer.observe(element)
    return () => {
      observer.disconnect()
      style.removeProperty('--toast-bottom')
    }
  }, [])
  return (
    <div ref={bar} className="gutter sticky bottom-0 z-10 grid gap-3 bg-sheet py-3.5 wrap-anywhere">
      {children}
    </div>
  )
}
