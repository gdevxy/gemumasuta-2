import { useEffect, useRef, useState } from 'react'
import { useMarks } from '@/api/books'
import { isAbort } from '@/api/client'
import type { Id, Mark } from '@/api/contract'
import { classes, Icon } from '@/ui'
import type { PlacedPage, Size } from './layout'
import type { OpenBook } from './pdf'

/** Pages that only rush by are never drawn. */
const RUSHING_BY = 70

interface Props {
  bookId: Id
  open: OpenBook | null
  place: PlacedPage
  top: number
  name: string
  words: string
  onSize: (page: number, size: Size) => void
  onMarks: (page: number, marks: Mark[]) => void
}

const letGo = (canvas: Element | null | undefined) => {
  if (canvas instanceof HTMLCanvasElement) canvas.width = canvas.height = 0
}

/** One sheet. Its place is there from the start, and what is printed on it follows. */
export function PageView({ bookId, open, place: { page, left, width, height }, top, name, words, onSize, onMarks }: Props) {
  const picture = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [drawn, setDrawn] = useState(false)
  const [failed, setFailed] = useState(false)
  const [natural, setNatural] = useState<number | null>(null)
  const marks = useMarks(bookId, page, words)

  useEffect(() => {
    if (!open || width < 1) return
    const stop = new AbortController()
    const timer = setTimeout(() => {
      open.draw(page, width, stop.signal).then(({ canvas, size }) => {
        if (stop.signal.aborted) return letGo(canvas)
        canvas.className = 'size-full'
        letGo(picture.current?.firstElementChild)
        picture.current?.replaceChildren(canvas)
        setDrawn(true)
        setFailed(false)
        setNatural(size.width)
        onSize(page, size)
      }, (error: unknown) => {
        if (!isAbort(error) && !stop.signal.aborted) setFailed(true)
      })
    }, RUSHING_BY)
    return () => {
      clearTimeout(timer)
      stop.abort()
    }
  }, [open, page, width, onSize])

  useEffect(() => {
    const layer = text.current
    if (!open || !drawn || !layer) return
    const stop = new AbortController()
    open.write(page, layer, stop.signal).catch(() => undefined)
    return () => {
      stop.abort()
      layer.replaceChildren()
    }
  }, [open, page, drawn])

  useEffect(() => {
    const shown = picture.current
    return () => {
      letGo(shown?.firstElementChild)
      open?.release(page)
    }
  }, [open, page])

  useEffect(() => {
    if (marks.data) onMarks(page, marks.data)
  }, [marks.data, page, onMarks])

  return (
    <div role="group" aria-label={name} aria-busy={!drawn} data-page={page} className="book-page absolute" style={{ left, top, width, height }}>
      {!drawn && !failed && <span aria-hidden="true" className="book-page-waiting absolute inset-0 grid place-items-center text-[15px]">{name}</span>}
      {failed && <p className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-6 text-center"><Icon name="alert" size={28} />{name} can't be shown.</p>}
      <div ref={picture} className={classes('absolute inset-0 transition-opacity duration-200', !drawn && 'opacity-0')} />
      {words !== '' && drawn && marks.data?.map((mark, index) => (
        <span key={index} data-mark className="book-mark absolute" style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%`, width: `${mark.width * 100}%`, height: `${mark.height * 100}%` }} />
      ))}
      <div ref={text} className="book-text" style={{ '--total-scale-factor': natural ? width / natural : 1 } as React.CSSProperties} />
    </div>
  )
}
