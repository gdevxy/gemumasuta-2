import * as Radix from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { classes } from './classes'
import { IconButton } from './Button'

interface OverlayProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

const VEIL = 'fixed inset-0 z-40 bg-veil animate-[fade_.2s]'

/** A question that needs an answer before going on. */
export function Dialog({ open, onClose, title, children, actions }: OverlayProps & { actions?: ReactNode }) {
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className={VEIL} />
        <Radix.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 max-h-[92dvh] w-[min(560px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 animate-[fade_.2s] overflow-y-auto rounded-panel bg-sheet p-6 outline-none sm:p-8"
        >
          <Radix.Title className="font-display text-title">{title}</Radix.Title>
          <div className="mt-3">{children}</div>
          {actions && <div className="mt-6 flex flex-wrap gap-2.5">{actions}</div>}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}

/** Something to look at or work on beside the page. `cover` fills the top edge to edge. The title stays in sight, beside the button that closes it. */
export function Drawer({ open, onClose, title, children, cover }: OverlayProps & { cover?: ReactNode }) {
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className={VEIL} />
        <Radix.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 w-[min(660px,100vw)] animate-[slide-in_.3s_cubic-bezier(.2,.8,.2,1)] overflow-y-auto overscroll-contain bg-sheet outline-none"
        >
          <Radix.Close asChild>
            <IconButton icon="close" label="Close" className="fixed top-3.5 right-4 z-10 bg-sheet! text-ink!" />
          </Radix.Close>
          {cover}
          <Radix.Title className="sticky top-0 z-1 flex min-h-18 items-center bg-sheet py-2 pr-18 pl-5 font-display text-title sm:pl-7">{title}</Radix.Title>
          <div className="px-5 pt-1 pb-12 sm:px-7">{children}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}

export function Disclosure({
  title,
  children,
  defaultOpen = false,
  className,
}: {
  title: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  className?: string
}) {
  return (
    <details open={defaultOpen} className={classes('group rounded-panel bg-panel', className)}>
      <summary className="flex min-h-[54px] list-none items-center justify-between gap-3 rounded-panel px-4.5 py-3 text-lg font-bold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">{title}</span>
        <span
          aria-hidden="true"
          className="-mt-1.5 mr-1 size-2.5 shrink-0 rotate-45 border-r-3 border-b-3 border-accent transition-transform group-open:mt-1.5 group-open:-rotate-135"
        />
      </summary>
      <div className="px-4.5 pb-4.5">{children}</div>
    </details>
  )
}
