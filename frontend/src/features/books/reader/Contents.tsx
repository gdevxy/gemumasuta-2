import { useEffect, useRef, useState } from 'react'
import { useContents } from '@/api/books'
import type { Book, Chapter } from '@/api/contract'
import { classes, ErrorNote, Icon } from '@/ui'
import { chaptersAt } from './numbering'

interface EntryProps { chapter: Chapter; besideFolds: boolean; here: Chapter[]; onGo: (page: number) => void }

const Entry = ({ chapter, besideFolds, here, onGo }: EntryProps) => {
  const isAround = here.includes(chapter)
  const isHere = here.at(-1) === chapter
  const [folded, setFolded] = useState<boolean | null>(null)
  const open = folded === null ? isAround : !folded
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (isHere) button.current?.scrollIntoView({ block: 'nearest' }) }, [isHere])
  return (
    <li>
      <div className="flex items-stretch">
        {chapter.chapters.length > 0
          ? <button type="button" aria-expanded={open} aria-label={`What is in ${chapter.title}`} onClick={() => setFolded(open)}
              className="grid w-11 shrink-0 place-items-center text-mute hover:text-ink focus-visible:-outline-offset-3">
              <span className={classes('transition-transform', !open && '-rotate-90')}><Icon name="down" size={17} /></span>
            </button>
          : <span className={classes('shrink-0', besideFolds ? 'w-11' : 'w-3.5')} />}
        <button ref={button} type="button" aria-current={isHere ? 'location' : undefined} onClick={() => onGo(chapter.page)}
          className={classes('flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-control py-1.5 pr-3 pl-1.5 text-left leading-snug focus-visible:-outline-offset-3', isHere ? 'bg-soft-strong font-bold' : 'hover:bg-soft')}>
          <span className="min-w-0 flex-1 wrap-anywhere">{chapter.title}</span>
          <span className="shrink-0 text-[15px] text-mute tabular-nums"><span className="sr-only">page </span>{chapter.printed ?? chapter.page}</span>
        </button>
      </div>
      {open && chapter.chapters.length > 0 && <List chapters={chapter.chapters} here={here} onGo={onGo} className="ml-6 border-l border-line" />}
    </li>
  )
}

const List = ({ chapters, className, ...rest }: { chapters: Chapter[]; className?: string } & Omit<EntryProps, 'chapter' | 'besideFolds'>) => {
  const besideFolds = chapters.some((chapter) => chapter.chapters.length > 0)
  return <ul className={className}>{chapters.map((chapter, index) => <Entry key={`${index} ${chapter.title}`} chapter={chapter} besideFolds={besideFolds} {...rest} />)}</ul>
}

/** The book's own chapters, open where the GM is. */
export function Contents({ book, page, onGo }: { book: Book; page: number; onGo: (page: number) => void }) {
  const contents = useContents(book.id)
  if (contents.isPending) return <p role="status" className="px-4 py-3 text-mute">Fetching the contents</p>
  if (contents.isError) return <ErrorNote error={contents.error} title="The contents didn't load" onRetry={() => void contents.refetch()} />
  if (contents.data.length === 0) return <p className="px-4 py-3 text-pretty text-mute">{book.state === 'READING' ? 'The contents appear once more of the book is read.' : 'This book has no contents. Type a page number below to go there.'}</p>
  return <div lang={book.language ?? undefined} className="pr-1.5"><List chapters={contents.data} here={chaptersAt(contents.data, page)} onGo={onGo} /></div>
}
