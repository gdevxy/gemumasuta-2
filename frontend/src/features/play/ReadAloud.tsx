import { useEffect, useEffectEvent, useRef, type KeyboardEvent } from 'react'
import { classes, EditableText } from '@/ui'
import { scrollMotion } from './motion'

const TAKES_SPACE = 'input, textarea, select, summary, a, button, [role="button"], [role="dialog"], [contenteditable="true"]'

/** Space goes on reading, unless it means something else where the GM is. */
export const useSpaceKey = (onSpace: () => void) => {
  const press = useEffectEvent(onSpace)
  useEffect(() => {
    const listen = (event: globalThis.KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest(TAKES_SPACE)) return
      if (document.querySelector('[role="dialog"]')) return
      event.preventDefault()
      press()
    }
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])
}

const currentParagraph = (list: HTMLElement | null) => list?.querySelector<HTMLElement>('[aria-current]')

interface Props {
  paragraphs: string[]
  /** How many paragraphs were read. The next one is highlighted. */
  read: number
  onRead: (upTo: number) => void
}

export const ReadAloud = ({ paragraphs, read, onRead }: Props) => {
  const list = useRef<HTMLDivElement>(null)
  const lastSeen = useRef(read)

  useEffect(() => currentParagraph(list.current)?.focus({ preventScroll: true }), [])
  useEffect(() => {
    if (lastSeen.current === read) return
    lastSeen.current = read
    const current = currentParagraph(list.current)
    if (list.current?.contains(document.activeElement)) current?.focus({ preventScroll: true })
    current?.scrollIntoView({ block: 'center', behavior: scrollMotion() })
  }, [read])

  const goOn = () => { if (read < paragraphs.length) onRead(read + 1) }
  useSpaceKey(goOn)

  const goOnFromParagraph = (event: KeyboardEvent) => {
    if (event.key !== ' ') return
    event.preventDefault()
    if (!event.repeat) goOn()
  }

  return (
    <div ref={list} role="group" aria-label="Read aloud" className="grid gap-1 rounded-t-panel bg-panel py-4 pr-4 text-read min-[74rem]:pr-6">
      {paragraphs.map((text, index) => (
        <button key={index} type="button" aria-current={index === read ? 'step' : undefined} onKeyUp={(event) => event.key === ' ' && event.preventDefault()}
          onKeyDown={goOnFromParagraph} onClick={() => onRead(index === read ? index + 1 : index)}
          className={classes('w-full border-l-4 py-2.5 pr-1 pl-4 text-left whitespace-pre-line transition-colors min-[74rem]:pl-5',
            index === read ? 'border-accent' : 'border-transparent', index < read && 'text-mute')}>
          {text}
          {index < read && <span className="sr-only"> (already read)</span>}
        </button>
      ))}
    </div>
  )
}

export const EditReadAloud = ({ paragraphs, onChange }: { paragraphs: string[]; onChange: (paragraphs: string[]) => void }) => (
  <div className="grid gap-3 rounded-t-panel bg-panel px-5 py-5 text-read">
    {paragraphs.map((text, index) => (
      <EditableText key={index} label={`Paragraph ${index + 1}`} value={text}
        onChange={(next) => onChange(paragraphs.map((other, at) => (at === index ? next : other)))} />
    ))}
    <button type="button" onClick={() => onChange([...paragraphs, ''])} className="min-h-11 justify-self-start text-[17px] font-bold underline underline-offset-4">
      Add a paragraph
    </button>
  </div>
)
