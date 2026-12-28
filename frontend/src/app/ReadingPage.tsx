import { type ReactNode, useId } from 'react'
import { Link } from 'react-router'
import { Backdrop, BrandMark, classes } from '@/ui'
import { PageBar } from './PageBar'

const SOURCE = 'https://github.com/gdevxy/gemumasuta-app'
const LINK = 'underline decoration-line decoration-2 underline-offset-4 hover:decoration-current'

export const External = ({ to, children = to }: { to: string; children?: string }) => <a href={to} rel="noreferrer" target="_blank" className={classes('wrap-anywhere', LINK)}>{children}</a>

export const SourceLink = () => (
  <a href={SOURCE} rel="noreferrer" target="_blank" className={LINK}>
    <span className="whitespace-nowrap"><BrandMark of="github" className="mr-1.5 inline size-[1em] align-[-0.125em]" />github.com/</span><wbr />gdevxy/<wbr />gemumasuta-app
  </a>
)

export const Internal = ({ to, children }: { to: string; children: string }) => <Link to={to} className={LINK}>{children}</Link>

export function Passage({ title, children }: { title: string; children: ReactNode }) {
  const heading = useId()
  return (
    <section aria-labelledby={heading} className="mt-10 grid gap-x-14 gap-y-2 border-t border-line pt-8 lg:grid-cols-[300px_minmax(0,1fr)]">
      <h2 id={heading} className="font-display text-title">{title}</h2>
      <div className="grid max-w-[720px] gap-3 text-read text-pretty">{children}</div>
    </section>
  )
}

export const Points = ({ children }: { children: ReactNode }) => <ul className="grid list-disc gap-2 pl-6 marker:text-mute">{children}</ul>

/** For what belongs to no story and is only read. */
export const ReadingPage = ({ title, line, children }: { title: string; line?: string; children: ReactNode }) => (
  <div className="relative isolate min-h-dvh">
    <Backdrop mood="SKYLINE" tone="quiet" />
    <PageBar />
    <main className="gutter pb-20">
      <div className="mx-auto max-w-[1080px]">
        <h1 className="pt-[clamp(8px,3vh,32px)] font-display text-hero">{title}</h1>
        {line && <p className="mt-3 text-mute">{line}</p>}
        {children}
      </div>
    </main>
  </div>
)
