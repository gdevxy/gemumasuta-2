import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Backdrop } from '@/ui'

const SRD = 'https://www.dndbeyond.com/srd'
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/legalcode'

const External = ({ to }: { to: string }) => <a href={to} rel="noreferrer" target="_blank" className="break-all underline underline-offset-4">{to}</a>

function Credit({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-display text-title">{title}</h2>
      <div className="mt-2 grid gap-3 text-read text-pretty">{children}</div>
    </section>
  )
}

/** The wording of the first two is prescribed by their licences. */
export function CreditsPage() {
  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <header className="gutter flex min-h-[66px] items-center">
        <Link to="/" className="flex min-h-13 items-center font-display text-[25px] text-mute hover:text-ink">
          Stories
        </Link>
      </header>
      <main className="gutter pb-20">
        <div className="max-w-[820px]">
          <h1 className="pt-[clamp(8px,3vh,32px)] font-display text-hero">Credits</h1>
          <Credit title="Fifth Edition">
            <p>
              This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <External to={SRD} />.
              The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <External to={CC_BY} />.
            </p>
          </Credit>
          <Credit title="Draw Steel">
            <p>
              Gemumasuta is an independent product published under the DRAW STEEL Creator License and is not affiliated with MCDM Productions, LLC.
              DRAW STEEL © 2026 MCDM Productions, LLC.
            </p>
          </Credit>
          <Credit title="Every game">
            <p>Gemumasuta contains no rulebooks. You need the rules of your game to play it. The names of games belong to their owners.</p>
          </Credit>
        </div>
      </main>
    </div>
  )
}
