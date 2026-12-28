import { useState } from 'react'
import { useRemoveBook, useWriteBook, wordsOf } from '@/api/books'
import type { Book, Game } from '@/api/contract'
import { Button, Dialog, ErrorNote, useToast } from '@/ui'
import { BookFields } from './BookFields'

export function EditBook({ book, games, onClose }: { book: Book; games: Game[]; onClose: () => void }) {
  const [words, setWords] = useState(wordsOf(book))
  const [tried, setTried] = useState(false)
  const write = useWriteBook()
  const save = () => {
    setTried(true)
    const title = words.title.trim()
    if (title) write.mutate({ id: book.id, words: { ...words, title } }, { onSuccess: onClose })
  }
  return (
    <Dialog wide open onClose={onClose} title="What is this book?"
      actions={<><Button look="go" onClick={save} disabled={write.isPending}>Save</Button><Button onClick={onClose}>Leave it as it was</Button></>}>
      <BookFields words={words} games={games} onChange={setWords} error={tried && !words.title.trim() ? 'Give it a name.' : undefined} />
      {write.isError && <ErrorNote error={write.error} className="mt-4 bg-transparent! p-0!" />}
    </Dialog>
  )
}

export function RemoveBook({ book, onClose }: { book: Book; onClose: () => void }) {
  const remove = useRemoveBook()
  const toast = useToast()
  const go = () => remove.mutate(book.id, {
    onSuccess: () => {
      onClose()
      toast(`${book.title} is no longer on your shelf`)
    },
  })
  return (
    <Dialog open onClose={onClose} title={`Remove ${book.title}?`}
      actions={<><Button look="go" onClick={go} disabled={remove.isPending}>Remove it</Button><Button onClick={onClose}>Keep it</Button></>}>
      <p className="text-pretty">Its pages can no longer be looked up, and stories lose those they keep at hand. The file on your own device stays where it is.</p>
      {remove.isError && <ErrorNote error={remove.error} className="mt-4 bg-transparent! p-0!" />}
    </Dialog>
  )
}
