import type { Book, BookWords } from '@/api/contract'

export interface Candidate { key: string; file: File; words: BookWords; problem: string | null }

const LARGEST = 300 * 1024 * 1024
/** Readers accept a little noise before the mark of a PDF, and so do shops. */
const MARK_WITHIN = 1024

export async function problemWith(file: File): Promise<string | null> {
  if (file.size === 0) return 'This file is empty.'
  if (file.size > LARGEST) return 'This file is larger than 300 MB, which is the most a book can be.'
  const start = await file.slice(0, MARK_WITHIN).text().catch(() => null)
  if (start === null) return "This file can't be opened."
  return start.includes('%PDF-') ? null : 'This is not a PDF.'
}

const plain = (title: string) => title.trim().toLocaleLowerCase()

/** The same name in the same game is most often the same book. The fingerprint finds out for sure, but only later. */
export const looksFamiliar = ({ title, game }: BookWords, books: Pick<Book, 'title' | 'game'>[]) =>
  books.some((book) => book.game === game && plain(book.title) === plain(title))

export const roomLeft = (most: number, onShelf: number, onTheirWay: number) => Math.max(0, most - onShelf - onTheirWay)
