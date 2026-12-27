import type { PageRef } from '@/api/contract'
import { classes, Icon, type IconName } from '@/ui'
import { useBooksAtHand } from './atHand'
import { pageName } from './words'

const PILL = 'inline-flex min-h-7.5 items-center gap-1.5 rounded-control text-[15px] leading-tight font-bold whitespace-nowrap'

interface PageButtonProps {
  page: PageRef
  /** Marked on the page. */
  words?: string
  title?: string | null
  /** For where opening a page takes more than that. */
  onOpen?: () => void
  className?: string
}

/** The sign of everything that stands in a book, and the way to it. Without the books at hand it only says where. */
export function PageButton({ page, words = '', title = null, onOpen, className }: PageButtonProps) {
  const { available, open } = useBooksAtHand()
  const look = classes(PILL, 'text-known', className)
  const content = <><Icon name="book" size={17} />{pageName(page)}</>
  if (!available) return <span className={look} title={page.book}>{content}</span>
  return (
    <button type="button" aria-label={`${pageName(page)} of ${page.book}`} title={`${pageName(page)}, ${page.book}`}
      onClick={onOpen ?? (() => open({ bookId: page.bookId, page: page.page, words, title }))}
      className={classes(look, 'relative bg-sheet px-2.5 inset-ring inset-ring-known/55 transition-shadow after:absolute after:-inset-x-1 after:-inset-y-2 hover:inset-ring-2 hover:inset-ring-known')}>
      {content}
    </button>
  )
}

const SIGNS: Record<'STORY' | 'MADE_UP', { icon: IconName; text: string; look: string }> = {
  STORY: { icon: 'scroll', text: 'From your story', look: 'text-ink' },
  MADE_UP: { icon: 'companion', text: 'Made up', look: 'text-mute' },
}

/** Says at a glance that something does not stand in a book: the story has it already, or it was made up for this moment. */
export const Truth = ({ kind, className }: { kind: keyof typeof SIGNS; className?: string }) => {
  const { icon, text, look } = SIGNS[kind]
  return <span className={classes(PILL, look, className)}><Icon name={icon} size={17} />{text}</span>
}
