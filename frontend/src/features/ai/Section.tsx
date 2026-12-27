import { type ReactNode, useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/** `settled` says that nothing on the page will move any more, so that a link to a section ends at the right place. */
export function Section({ id, title, line, settled, children }: { id: string; title: string; line: string; settled: boolean; children: ReactNode }) {
  const { hash } = useLocation()
  const asked = hash === `#${id}`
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
      <div className="grid content-start gap-2">{children}</div>
    </section>
  )
}
