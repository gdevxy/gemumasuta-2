import { useSamples } from '@/api/samples'
import { COFFEE } from '@/app/coffee'
import { Icon } from '@/ui'
import './coffee.css'

const Mug = () => (
  <svg viewBox="0 0 112 112" aria-hidden="true" fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" className="size-24 shrink-0 stroke-ink sm:size-28">
    <g className="steam stroke-mute" strokeWidth="4">
      <path d="M36 34c-6-7 6-11 0-20" />
      <path d="M52 34c-6-8 6-14 0-26" />
      <path d="M68 34c-6-7 6-11 0-20" />
    </g>
    <path d="M84 54h6a13 13 0 0 1 0 26h-7" />
    <path d="M20 44h64v36a18 18 0 0 1-18 18H38a18 18 0 0 1-18-18z" className="fill-sheet" />
    <g className="stroke-accent" strokeWidth="3">
      <path d="M52 53l15.6 9v18L52 89l-15.6-9V62z" />
      <path d="M52 61l9 15H43zM52 53v8M36.4 62L52 61l15.6 1M36.4 62L43 76l-6.6 4M67.6 62L61 76l6.6 4M43 76l9 13 9-13" strokeWidth="2" />
    </g>
    <path d="M10 106h84" className="stroke-line" />
  </svg>
)

/** The last thing on the page. It waits for the ready-made stories above it, so that it never moves away from under a finger. */
export function Coffee() {
  if (useSamples().isPending) return null
  return (
    <aside aria-labelledby="coffee" className="relative mt-14 flex items-center gap-x-8 gap-y-4 bg-panel p-6 max-sm:flex-col max-sm:text-center sm:px-10">
      <Mug />
      <div className="flex flex-1 flex-wrap items-center justify-between gap-x-10 gap-y-5 max-sm:justify-center">
        <div className="max-w-[600px]">
          <h2 id="coffee" className="font-display text-title text-balance">Free, and made with coffee</h2>
          <p className="mt-1 text-pretty text-mute">If Gemumasuta carried you through an evening, you can pay for the next cup.</p>
        </div>
        <a href={COFFEE} rel="noreferrer" target="_blank" className="inline-flex min-h-12 items-center gap-2.5 rounded-control bg-soft px-6 font-bold transition-colors after:absolute after:inset-0 hover:bg-soft-strong">
          Buy me a coffee<Icon name="outside" size={18} />
        </a>
      </div>
    </aside>
  )
}
