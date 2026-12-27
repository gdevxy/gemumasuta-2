import { useEffect, useState } from 'react'
import { coverUrl } from '@/api/books'
import type { Book } from '@/api/contract'
import type { Size } from './layout'

const LETTER: Size = { width: 612, height: 792 }

/** The cover has the shape of the pages, and is mostly there already. */
export function useShape({ id, cover }: Pick<Book, 'id' | 'cover'>): Size {
  const [shape, setShape] = useState(LETTER)
  useEffect(() => {
    if (!cover) return
    const picture = new Image()
    picture.onload = () => {
      if (picture.naturalWidth > 0) setShape({ width: LETTER.width, height: (LETTER.width * picture.naturalHeight) / picture.naturalWidth })
    }
    picture.src = coverUrl(id)
    return () => { picture.onload = null }
  }, [id, cover])
  return shape
}
