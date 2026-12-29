import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef } from 'react'
import type { Person } from '@/api/contract'
import { EditableSpeech, type Passage, voiceOf } from '@/speech'
import { Button, SectionTitle } from '@/ui'
import { type Caret, joinWithPrevious, readingTime, paste, split } from './paragraphs'

interface Props {
  paragraphs: string[]
  passages: Passage[]
  voices: ReadonlyMap<string, string>
  here: Person[]
  onChange: (paragraphs: string[]) => void
}

/** Text to read aloud, written like in any editor: Enter starts a new paragraph. */
export function ReadAloud({ paragraphs, passages, voices, here, onChange }: Props) {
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
    <div className="read-out rounded-panel bg-panel p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <SectionTitle icon="voice">Read aloud</SectionTitle>
        {paragraphs.some((text) => text.trim()) && <p className="text-mute">{readingTime(paragraphs)}</p>}
        <p className="mt-1 w-full text-mute">Start a line with a name, like this: Name (how): "Their words." It takes that person's colour, here and when you play. Put what they do in brackets.</p>
      </div>
      <div ref={list} className="grid gap-[.72em] text-read">
        {paragraphs.map((paragraph, index) => (
          <EditableSpeech
            key={index}
            passage={passages[index]}
            voice={voiceOf(voices, passages[index])}
            here={here}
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
    </div>
  )
}
