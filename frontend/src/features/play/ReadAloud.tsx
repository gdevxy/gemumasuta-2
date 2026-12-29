import { useEffect, useEffectEvent, useRef, type KeyboardEvent } from 'react'
import type { Person } from '@/api/contract'
import { EditableSpeech, type Part, type Passage, voiceOf } from '@/speech'
import { classes, Portrait, useStoryLanguage } from '@/ui'
import { scrollMotion } from './motion'

const TAKES_SPACE = 'input, textarea, select, summary, a, button, [role="button"], [contenteditable="true"]'

const COVERS_THE_PAGE = '[role="dialog"], [role="menu"]'

/** Space goes on reading, unless it means something else where the GM is. */
export const useSpaceKey = (onSpace: () => void) => {
  const press = useEffectEvent(onSpace)
  useEffect(() => {
    const listen = (event: globalThis.KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest(TAKES_SPACE)) return
      if (document.querySelector(COVERS_THE_PAGE)) return
      event.preventDefault()
      press()
    }
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])
}

const currentParagraph = (list: HTMLElement | null) => list?.querySelector<HTMLElement>('[aria-current]')

const Words = ({ parts, voice, read }: { parts: Part[]; voice?: string; read: boolean }) => parts.map(({ text, kind }, index) => (
  <span key={index} style={kind === 'spoken' && !read ? { color: voice } : undefined}
    className={classes(kind === 'spoken' && !voice && 'font-semibold', kind === 'direction' && 'text-[.8em]', kind === 'direction' && !read && 'text-known')}>{text}</span>
))

/** Speech stands beside the face of whoever says it, so a glance is enough to find the voice. */
const PassageText = ({ passage, voice, read, sameSpeaker }: { passage: Passage<Person>; voice?: string; read: boolean; sameSpeaker: boolean }) => {
  const { speaker, manner, parts } = passage
  const language = useStoryLanguage()
  const words = <span lang={language}><Words parts={parts} voice={voice} read={read} /></span>
  if (passage.kind === 'direction') return <span className="block leading-[1.2]">{words}</span>
  if (!speaker) return words
  return (
    <span className="grid grid-cols-[44px_minmax(0,1fr)] gap-x-3.5">
      <span>{!sameSpeaker && speaker.person && <Portrait person={speaker.person} className={classes('mt-1 h-13 w-11', read && 'opacity-60')} />}</span>
      <span>
        <span lang={language} className="block text-[17px] leading-snug">
          <b style={{ color: voice }}>{speaker.name}</b>
          {manner && <span className={classes(!read && 'text-known')}> ({manner})</span>}
        </span>
        {words}
      </span>
    </span>
  )
}

interface Props {
  passages: Passage<Person>[]
  voices: ReadonlyMap<string, string>
  /** How many paragraphs were read. The next one is highlighted. */
  read: number
  onRead: (upTo: number) => void
}

export const ReadAloud = ({ passages, voices, read, onRead }: Props) => {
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

  const goOn = () => { if (read < passages.length) onRead(read + 1) }
  useSpaceKey(goOn)

  const goOnFromParagraph = (event: KeyboardEvent) => {
    if (event.key !== ' ') return
    event.preventDefault()
    if (!event.repeat) goOn()
  }

  return (
    <div ref={list} role="group" aria-label="Read aloud" className="read-out grid gap-1 rounded-t-panel bg-panel py-4 text-read">
      {passages.map((passage, index) => (
        <button key={index} type="button" aria-current={index === read ? 'step' : undefined} onKeyUp={(event) => event.key === ' ' && event.preventDefault()}
          onKeyDown={goOnFromParagraph} onClick={() => onRead(index === read ? index + 1 : index)}
          className={classes('w-full border-l-4 py-2.5 pr-5 pl-4 text-left whitespace-pre-line transition-colors wide:pr-7 wide:pl-5',
            index === read ? 'border-accent bg-soft' : 'border-transparent', index < read && 'text-mute')}>
          <PassageText passage={passage} read={index < read} voice={voiceOf(voices, passage)}
            sameSpeaker={passage.speaker !== null && passage.speaker.name === passages.slice(0, index).findLast(({ speaker }) => speaker)?.speaker?.name} />
          {index < read && <span className="sr-only"> (already read)</span>}
        </button>
      ))}
    </div>
  )
}

interface EditProps {
  paragraphs: string[]
  passages: Passage<Person>[]
  voices: ReadonlyMap<string, string>
  here: Person[]
  onChange: (paragraphs: string[]) => void
}

export const EditReadAloud = ({ paragraphs, passages, voices, here, onChange }: EditProps) => (
  <div className="read-out grid gap-3 rounded-t-panel bg-panel px-5 py-5 text-read">
    {paragraphs.map((text, index) => (
      <EditableSpeech key={index} label={`Paragraph ${index + 1}`} value={text} passage={passages[index]} voice={voiceOf(voices, passages[index])} here={here}
        onChange={(next) => onChange(paragraphs.map((other, at) => (at === index ? next : other)))} />
    ))}
    <button type="button" onClick={() => onChange([...paragraphs, ''])} className="min-h-11 justify-self-start text-[17px] font-bold underline underline-offset-4">
      Add a paragraph
    </button>
  </div>
)
