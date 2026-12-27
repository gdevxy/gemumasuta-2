import { usePinning, usePins } from '@/api/books'
import type { Id } from '@/api/contract'
import { explain } from '@/api/client'
import { classes, Icon, SectionTitle, useToast } from '@/ui'
import { useBooksAtHand } from './atHand'
import { pageName } from './words'

/** The pages a story keeps at hand. `strip` is one line for where every line counts. */
export function Pins({ campaignId, look = 'list', titleClass = 'mb-3 font-display text-title', className }: { campaignId: Id; look?: 'list' | 'strip'; titleClass?: string; className?: string }) {
  const { available, open } = useBooksAtHand()
  const pins = usePins(available ? campaignId : null)
  const { pin: pinAgain, unpin } = usePinning(campaignId)
  const toast = useToast()
  if (!pins.data?.length) return null

  const putAway = (pin: (typeof pins.data)[number]) => unpin.mutate(pin.id, {
    onSuccess: () => toast(`${pin.title} is no longer at hand`, { undo: () => pinAgain.mutate(pin) }),
    onError: (error) => toast(`That didn't work. ${explain(error)}`),
  })
  const strip = look === 'strip'
  return (
    <section aria-label="Pages at hand" className={className}>
      {!strip && <SectionTitle icon="pin" className={titleClass}>At hand</SectionTitle>}
      <ul className={strip ? 'flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:thin]' : 'grid grid-cols-[minmax(0,1fr)] gap-1.5'}>
        {pins.data.map((pin) => (
          <li key={pin.id} className={classes('flex items-center rounded-[min(var(--round-panel),14px)] bg-panel', strip && 'max-w-80 shrink-0')}>
            <button type="button" onClick={() => open({ bookId: pin.bookId, page: pin.page, words: '', title: pin.title })}
              className="flex min-h-13 min-w-0 flex-1 items-center gap-2.5 rounded-[inherit] py-1.5 pl-3.5 text-left leading-tight hover:bg-soft">
              <span className="text-mute"><Icon name={strip ? 'pin' : 'book'} size={20} /></span>
              <span className="min-w-0">
                <b className="block truncate">{pin.title}</b>
                <span className="block truncate text-[15px] text-mute">{pageName(pin)}, {pin.book}</span>
              </span>
            </button>
            <button type="button" onClick={() => putAway(pin)} aria-label={`Put away ${pin.title}`} title="Put away" className="grid size-11 shrink-0 place-items-center rounded-control text-mute hover:bg-soft hover:text-ink"><Icon name="close" size={17} /></button>
          </li>
        ))}
      </ul>
    </section>
  )
}
