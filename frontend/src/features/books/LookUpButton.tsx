import { classes, Icon } from '@/ui'
import { LOOK_UP_KEYS, LOOK_UP_SHORTCUT, useBooksAtHand } from './atHand'

export const LookUpButton = ({ className }: { className?: string }) => {
  const { available, lookUp } = useBooksAtHand()
  if (!available) return null
  return (
    <button type="button" onClick={lookUp} aria-label="Look it up" aria-keyshortcuts={LOOK_UP_SHORTCUT} title={`Look it up in your books (${LOOK_UP_KEYS})`}
      className={classes('inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-control font-semibold transition-colors hover:bg-soft-strong lg:bg-soft lg:px-3.5', className)}>
      <Icon name="look" /><span className="max-lg:hidden">Look it up</span>
      <kbd aria-hidden="true" data-keys={LOOK_UP_KEYS} className="hidden before:content-[attr(data-keys)] rounded-[min(var(--round-panel),6px)] border border-current/40 px-1.5 text-[13px] leading-5 font-semibold text-mute xl:pointer-fine:inline" />
    </button>
  )
}
