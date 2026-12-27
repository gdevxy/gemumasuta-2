import * as Radix from '@radix-ui/react-dialog'
import { type ReactNode, useRef } from 'react'
import { classes } from './classes'
import { IconButton } from './Button'
import { Icon, type IconName } from './Icon'

interface OverlayProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

const VEIL = 'fixed inset-0 z-50 bg-veil animate-[fade_.2s]'

/** Radix gives the focus back only to a trigger of its own, and here anything can open an overlay. */
function useFocusBack() {
  const opener = useRef<Element | null>(null)
  return {
    onOpenAutoFocus: () => {
      opener.current = document.activeElement
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault()
      if (opener.current instanceof HTMLElement) opener.current.focus()
    },
  }
}

/** A form is read before its first button is pressed. */
const focusItself = (event: Event) => {
  event.preventDefault()
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
}

/** A question that needs an answer before going on. */
export function Dialog({ open, onClose, title, children, actions, wide = false }: OverlayProps & { actions?: ReactNode; wide?: boolean }) {
  const focusBack = useFocusBack()
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className={VEIL} />
        <Radix.Content
          aria-describedby={undefined}
          {...focusBack}
          {...(wide && { onOpenAutoFocus: (event) => { focusBack.onOpenAutoFocus(); focusItself(event) } })}
          className={classes('fixed inset-0 z-50 m-auto h-fit max-h-[92dvh] animate-[fade_.2s] overflow-y-auto rounded-panel bg-sheet p-6 outline-none sm:p-8', wide ? 'w-[min(880px,calc(100vw-24px))]' : 'w-[min(560px,calc(100vw-24px))]')}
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
  const focusBack = useFocusBack()
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className={VEIL} />
        <Radix.Content
          aria-describedby={undefined}
          {...focusBack}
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
  icon,
  children,
  defaultOpen = false,
  className,
}: {
  title: ReactNode
  icon?: IconName
  children: ReactNode
  defaultOpen?: boolean
  className?: string
}) {
  return (
    <details open={defaultOpen} className={classes('group rounded-panel bg-panel', className)}>
      <summary className="flex min-h-[54px] list-none items-center justify-between gap-3 rounded-panel px-4.5 py-3 text-lg font-bold [&::-webkit-details-marker]:hidden">
        {icon && <span className="text-mute"><Icon name={icon} size={20} /></span>}
        <span className="min-w-0 flex-1">{title}</span>
        <span
          aria-hidden="true"
          className="-mt-1.5 mr-1 size-2.5 shrink-0 rotate-45 border-r-3 border-b-3 border-accent transition-transform group-open:mt-1.5 group-open:-rotate-135"
        />
      </summary>
      <div className="px-4.5 pb-4.5">{children}</div>
    </details>
  )
}
