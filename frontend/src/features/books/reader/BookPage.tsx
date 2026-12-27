import { useCallback, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { useShelf } from '@/api/books'
import type { Book } from '@/api/contract'
import { Loading, Trouble } from '@/app/states'
import { ButtonLink, EmptyState, GamePage, Icon } from '@/ui'
import { type Place, Reader } from './Reader'

export function BookPage() {
  const { bookId } = useParams()
  const shelf = useShelf()
  if (shelf.data === null) return <Navigate to="/" replace />
  const book = shelf.data?.books.find(({ id }) => id === bookId)
  if (book) return <GamePage game={book.game}><OnePage key={book.id} book={book} /></GamePage>
  if (shelf.data) {
    return (
      <main className="gutter grid min-h-dvh content-center"><EmptyState as="h1" title="This book isn't on your shelf" action={<ButtonLink to="/books">To the sourcebooks</ButtonLink>}>It may have been removed.</EmptyState></main>
    )
  }
  if (shelf.isError) return <Trouble error={shelf.error} onRetry={() => void shelf.refetch()} />
  return <Loading />
}

const pageIn = (asked: URLSearchParams) => {
  const page = Number(asked.get('page'))
  return Number.isInteger(page) && page > 0 ? page : null
}

function OnePage({ book }: { book: Book }) {
  const [asked] = useSearchParams()
  const [start] = useState((): Place => ({ page: pageIn(asked), words: asked.get('q') ?? '', title: null }))
  /** Past the router, because nothing has to be drawn again only because a page was turned. */
  const follow = useCallback((page: number) => {
    const address = new URL(window.location.href)
    address.searchParams.set('page', String(page))
    window.history.replaceState(window.history.state, '', address)
  }, [])
  return (
    <main data-book-covers className="fixed inset-0">
      <Reader book={book} start={start} onPage={follow} heading="h1" takesFocus
        lead={<Link to="/books" aria-label="Sourcebooks" title="Sourcebooks" className="-ml-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-control font-bold hover:bg-soft sm:mr-2 sm:pr-3 sm:pl-1.5"><Icon name="back" /><span className="max-sm:hidden">Sourcebooks</span></Link>} />
    </main>
  )
}
