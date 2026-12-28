import { type ReactNode, useId } from 'react'
import { PageBar } from '@/app/PageBar'
import { Backdrop } from '@/ui'

const SRD = 'https://www.dndbeyond.com/srd'
const APACHE = 'https://www.apache.org/licenses/LICENSE-2.0'
const SOURCE = 'https://github.com/gdevxy/gemumasuta-2'
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/legalcode'

const External = ({ to, children = to }: { to: string; children?: string }) => <a href={to} rel="noreferrer" target="_blank" className="wrap-anywhere underline decoration-line decoration-2 underline-offset-4 hover:decoration-current">{children}</a>

function Credit({ title, children }: { title: string; children: ReactNode }) {
  const heading = useId()
  return (
    <section aria-labelledby={heading} className="mt-10 grid gap-x-14 gap-y-2 border-t border-line pt-8 lg:grid-cols-[300px_minmax(0,1fr)]">
      <h2 id={heading} className="font-display text-title">{title}</h2>
      <div className="grid max-w-[720px] gap-3 text-read text-pretty">{children}</div>
    </section>
  )
}

/** The wording of the first two is prescribed by their licences. */
export function CreditsPage() {
  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <PageBar />
      <main className="gutter pb-20">
        <div className="mx-auto max-w-[1080px]">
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
            <p>Gemumasuta brings no rulebooks of its own. You need the rules of your game to play it. The names of games belong to their owners.</p>
            <p>The books on your shelf are copies you own and added yourself. Only you can open them, and nobody else learns that they are yours.</p>
          </Credit>
          <Credit title="Assistants and accounts">
            <p>The names and marks of Google, Gemini, OpenAI, ChatGPT, Claude, GitHub and Discord belong to their owners, and only show what you are connected to.</p>
          </Credit>
          <Credit title="Showing your books">
            <p>
              Pages are shown with PDF.js by the Mozilla Foundation and its contributors, under the Apache License 2.0, available at <External to={APACHE} />.
              Its letters and decoders come with it: the Foxit fonts by the PDFium authors, the Liberation fonts under the SIL Open Font License, the character maps by Adobe, and OpenJPEG, JBIG2 and QCMS.
            </p>
            <p>Files are recognised with noble-hashes by Paul Miller, under the MIT License.</p>
          </Credit>
          <Credit title="Source">
            <p>Gemumasuta is free software under the GNU Affero General Public License, version 3. You can read its source, change it and run your own.</p>
            <p><External to={SOURCE}>github.com/gdevxy/gemumasuta-2</External></p>
          </Credit>
        </div>
      </main>
    </div>
  )
}
