import { type ReactNode, useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

interface Props {
  id: string
  title: string
  line: ReactNode
  /** Says that nothing on the page will move any more, so that a link to a section ends at the right place. */
  settled?: boolean
  /** The page opens at this section, whatever the address says. */
  opensHere?: boolean
  children: ReactNode
}

/** One subject of a page about the person: what it is on the left, what can be done on the right. */
export function Section({ id, title, line, settled = true, opensHere = false, children }: Props) {
  const { hash } = useLocation()
  const asked = opensHere || hash === `#${id}`
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (asked) heading.current?.focus({ preventScroll: true })
  }, [asked])
  useEffect(() => {
    if (asked && settled) heading.current?.scrollIntoView()
  }, [asked, settled])

  return (
    <section aria-labelledby={id} className="mt-10 grid gap-x-14 gap-y-5 border-t border-line pt-8 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div>
        <h2 id={id} ref={heading} tabIndex={-1} className="scroll-mt-6 font-display text-title outline-none">{title}</h2>
        <p className="mt-2 max-w-[620px] text-pretty text-mute">{line}</p>
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">{children}</div>
    </section>
  )
}
