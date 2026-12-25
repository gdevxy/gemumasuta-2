import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef } from 'react'
import { Button, EditableText } from '@/ui'
import { type Caret, joinWithPrevious, readingTime, paste, split } from './paragraphs'

/** Text to read aloud, written like in any editor: Enter starts a new paragraph. */
export function ReadAloud({ paragraphs, onChange }: { paragraphs: string[]; onChange: (paragraphs: string[]) => void }) {
  const list = useRef<HTMLDivElement>(null)
  const nextCaret = useRef<Caret | null>(null)

  useEffect(() => {
    if (!nextCaret.current) return
    const { paragraph, offset } = nextCaret.current
    nextCaret.current = null
    const field = list.current?.querySelectorAll('textarea')[paragraph]
    field?.focus()
    field?.setSelectionRange(offset, offset)
  })

  const apply = (edit: { paragraphs: string[]; caret: Caret }) => {
    nextCaret.current = edit.caret
    onChange(edit.paragraphs)
  }

  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const { selectionStart, selectionEnd } = event.currentTarget
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      apply(split(paragraphs, { paragraph: index, offset: selectionStart }))
    }
    if (event.key === 'Backspace' && index > 0 && selectionStart === 0 && selectionEnd === 0) {
      event.preventDefault()
      apply(joinWithPrevious(paragraphs, index))
    }
  }

  const onPaste = (index: number) => (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const text = event.clipboardData.getData('text/plain')
    if (!/\n\s*\n/.test(text)) return
    event.preventDefault()
    const { selectionStart, selectionEnd } = event.currentTarget
    apply(paste(paragraphs, { paragraph: index, offset: selectionStart }, selectionEnd, text))
  }

  const add = () => apply({ paragraphs: [...paragraphs, ''], caret: { paragraph: paragraphs.length, offset: 0 } })

  return (
    <section className="rounded-panel bg-panel p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-display text-title">Read aloud</h2>
        <p className="text-mute">{readingTime(paragraphs)}</p>
        <p className="mt-1 w-full text-mute">To see who is talking when you play, write it like this: Name (how): "Their words." Put what they do in brackets.</p>
      </div>
      <div ref={list} className="grid gap-[.72em] text-read">
        {paragraphs.map((paragraph, index) => (
          <EditableText
            key={index}
            label={`Paragraph ${index + 1}`}
            placeholder={index === 0 ? 'What they see first when they walk in' : 'Go on'}
            value={paragraph}
            onChange={(text) => onChange(paragraphs.map((old, at) => (at === index ? text : old)))}
            onKeyDown={onKeyDown(index)}
            onPaste={onPaste(index)}
          />
        ))}
      </div>
      <Button icon="add" className="mt-5" onClick={add}>
        Add a paragraph
      </Button>
    </section>
  )
}
