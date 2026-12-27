import * as Radix from '@radix-ui/react-dialog'
import { type KeyboardEvent, lazy, Suspense, useRef, useState } from 'react'
import type { GameKey, Id } from '@/api/contract'
import { Icon } from '@/ui'
import type { Asked, Somebody } from '../atHand'
import type { View } from './Answers'

export const answersFile = () => import('./Answers')
const Answers = lazy(answersFile)

const NOTHING_YET: View = { listId: '', activeId: undefined, expanded: false, stale: true }

interface Props { game: GameKey; campaignId: Id; onClose: () => void; onOpen: (asked: Asked) => void; onBring: (somebody: Somebody) => void }

/** One field for all books of the game, over whatever is on the screen. It is there with the key that asks for it, and the answers follow. */
export function LookUp({ game, campaignId, onClose, onOpen, onBring }: Props) {
  const [typed, setTyped] = useState('')
  const [view, setView] = useState(NOTHING_YET)
  const { listId, activeId, expanded, stale } = view
  const isWaiting = stale && (view !== NOTHING_YET || typed !== '')
  /** Whoever types fast and presses Enter gets the best page as soon as it is known. */
  const hurried = useRef(false)
  const keys = useRef<((event: KeyboardEvent) => void) | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const opener = useRef<Element | null>(null)
  const opened = useRef(false)

  const type = (next: string) => {
    hurried.current = false
    setTyped(next)
  }
  const hurry = () => { hurried.current = true }
  const takeHurry = () => {
    const was = hurried.current
    hurried.current = false
    return was
  }
  const press = (event: KeyboardEvent) => {
    if (keys.current) return keys.current(event)
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    hurry()
    event.preventDefault()
  }

  return (
    <Radix.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-50 animate-[fade_.12s] bg-veil/70" />
        <Radix.Content aria-describedby={undefined}
          onOpenAutoFocus={() => { opener.current = document.activeElement }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (!opened.current && opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true })
          }}
          className="fixed inset-0 z-50 flex animate-[fade_.12s] flex-col overflow-hidden bg-sheet text-ink outline-none sm:inset-x-0 sm:top-[max(12px,9dvh)] sm:bottom-auto sm:mx-auto sm:max-h-[min(82dvh,860px)] sm:w-[min(780px,calc(100vw-24px))] sm:rounded-panel sm:border sm:border-line sm:shadow-[0_40px_120px_-20px_rgb(0_0_0/.7)]">
          <Radix.Title className="sr-only">Look it up</Radix.Title>
          <div className="relative flex shrink-0 items-center gap-1 border-b border-line pr-2 pl-4 sm:pl-5">
            <span aria-hidden="true" className="text-mute"><Icon name="look" size={24} /></span>
            <input ref={field} role="combobox" aria-label="Look it up" aria-expanded={expanded} aria-controls={listId || undefined} aria-autocomplete="list" aria-activedescendant={activeId}
              autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" placeholder="Look it up" value={typed} onChange={(event) => type(event.target.value)} onKeyDown={press}
              className="min-h-16 min-w-0 flex-1 bg-transparent px-3 font-display text-[27px] outline-none sm:min-h-18 sm:text-[32px]" />
            {typed !== '' && <button type="button" onClick={() => { type(''); field.current?.focus() }} className="min-h-11 rounded-control px-3 font-semibold text-mute hover:bg-soft hover:text-ink max-sm:hidden">Clear</button>}
            <Radix.Close className="min-h-11 rounded-control px-3 font-semibold text-mute hover:bg-soft hover:text-ink"><span className="sm:hidden">Cancel</span><kbd className="font-[inherit] max-sm:hidden" aria-label="Close">Esc</kbd></Radix.Close>
            {isWaiting && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 animate-[fade_.2s_.25s_both] overflow-hidden"><span className="block h-full w-1/4 animate-[working_.9s_ease-in-out_infinite_alternate] bg-accent" /></span>}
          </div>
          <Suspense>
            <Answers game={game} campaignId={campaignId} typed={typed} onType={type} onHurry={hurry} takeHurry={takeHurry} keys={keys} onView={setView} onBring={onBring} onOpen={(asked) => {
              opened.current = true
              onOpen(asked)
            }} />
          </Suspense>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
