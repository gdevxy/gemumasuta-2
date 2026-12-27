import type { Book } from '@/api/contract'
import { useBooksCanAnswer } from '@/api/fromBooks'
import { IconButton } from '@/ui'
import { useBooksAtHand } from '../atHand'

export function BringFromPage({ book, page, printed }: { book: Book; page: number; printed: string | null }) {
  const { bring } = useBooksAtHand()
  if (!useBooksCanAnswer()) return null
  return <IconButton icon="bring" label="Bring somebody on this page into the story" onClick={() => bring({ bookId: book.id, book: book.title, page, printed, name: '' })} />
}
