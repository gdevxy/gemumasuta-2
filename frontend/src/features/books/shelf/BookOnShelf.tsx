import * as Menu from '@radix-ui/react-dropdown-menu'
import { Link } from 'react-router'
import type { Book } from '@/api/contract'
import { LanguageMark } from '@/language'
import { Icon, IconButton, type IconName } from '@/ui'
import { MENU, MENU_ITEM } from '@/ui/menu'
import { Cover } from '../Cover'
import { KINDS, pagesText, readText, stateText } from '../words'

interface Props { book: Book; onEdit: () => void; onRemove: () => void }

const Line = ({ icon, children, onSelect }: { icon: IconName; children: string; onSelect: () => void }) => (
  <Menu.Item className={MENU_ITEM} onSelect={onSelect}><span className="grid w-6 place-items-center text-mute"><Icon name={icon} /></span>{children}</Menu.Item>
)

const Progress = ({ share }: { share: number }) => <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-soft-strong"><span className="block h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${share * 100}%` }} /></span>

/** Stands on the board, with its label below. */
export function BookOnShelf({ book, onEdit, onRemove }: Props) {
  const state = stateText(book)
  const begun = book.place > 1
  return (
    <li className="group/book relative">
      <div className="book-board">
        <Cover book={book} className="aspect-[17/23] w-full transition-transform duration-300 ease-out group-hover/book:-translate-y-2 group-has-[a:focus-visible]/book:-translate-y-2" />
        {begun && <span aria-hidden="true" className="book-ribbon transition-transform duration-300 ease-out group-hover/book:-translate-y-2" />}
      </div>
      <div className="relative pt-5">
        <div className="text-[15.5px] leading-snug">
          <h3 className="pr-8 text-[17px] leading-tight font-bold wrap-anywhere">
            <Link to={`/books/${book.id}`} lang={book.language ?? undefined} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-control focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-(--focus)">{book.title}</Link>
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-mute"><span>{KINDS[book.kind]}, {pagesText(book.pages)}</span><LanguageMark language={book.language} /></p>
          {state && <p className="text-pretty text-mute">{state}</p>}
          {book.state === 'READING' && <Progress share={book.read / book.pages} />}
          {begun && <><p className="text-mute">{readText(book)}</p>{book.state !== 'READING' && <Progress share={book.place / book.pages} />}</>}
        </div>
        <Menu.Root modal={false}>
          <Menu.Trigger asChild><IconButton icon="more" label={`More about ${book.title}`} className="absolute! top-2 -right-3 z-1" /></Menu.Trigger>
          <Menu.Portal>
            <Menu.Content align="end" sideOffset={4} collisionPadding={12} loop className={`${MENU} w-60`}>
              <Line icon="pen" onSelect={onEdit}>Correct its details</Line>
              <Line icon="remove" onSelect={onRemove}>Remove it</Line>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
    </li>
  )
}
