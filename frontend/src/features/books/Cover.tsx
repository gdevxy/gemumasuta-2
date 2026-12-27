import { useState } from 'react'
import { coverUrl } from '@/api/books'
import type { Book } from '@/api/contract'
import { classes } from '@/ui'
import './books.css'

type Shown = Pick<Book, 'id' | 'title' | 'language' | 'cover'>

/** Its first page, or a plain binding with its name until that is there. */
export function Cover({ book, small = false, className }: { book: Shown; small?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false)
  const shown = book.cover && !failed
  return (
    <span aria-hidden="true" className={classes('book-cover relative block overflow-hidden', className)}>
      {shown
        ? <img src={coverUrl(book.id)} alt="" loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />
        : <span className="absolute inset-0 bg-[linear-gradient(120deg,var(--accent),color-mix(in_srgb,var(--accent)_55%,#000))] text-on-accent">
          {!small && <span lang={book.language ?? undefined} className="absolute inset-x-[11%] top-[13%] line-clamp-5 border-t-2 border-current/50 pt-[9%] font-display text-[clamp(17px,1.9vw,25px)] leading-[1.08] text-balance wrap-anywhere">{book.title}</span>}
        </span>}
      <span className="book-cover-light absolute inset-0" />
    </span>
  )
}
