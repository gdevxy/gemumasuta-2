import { Fragment, useEffect, useRef, useState } from 'react'
import { classes } from './classes'
import { Icon } from './Icon'

const ANSWERED_FOR = 2200
const COPY_KEYS = /mac|iphone|ipad/i.test(navigator.userAgent) ? '⌘C' : 'Ctrl+C'

type Answer = 'copied' | 'refused' | null

/** Something to type elsewhere, with a button that answers in place. Where copying is not allowed, the text is selected instead. */
export function CopyField({ text, label, className }: { text: string; label: string; className?: string }) {
  const [answer, setAnswer] = useState<Answer>(null)
  const words = useRef<HTMLElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    clearTimeout(timer.current)
    setAnswer(null)
    try {
      await navigator.clipboard.writeText(text)
      setAnswer('copied')
      timer.current = setTimeout(() => setAnswer(null), ANSWERED_FOR)
    } catch {
      if (words.current) window.getSelection()?.selectAllChildren(words.current)
      setAnswer('refused')
    }
  }
  const copied = answer === 'copied'
  return (
    <div className={classes('min-w-0', className)}>
      <div className="flex items-stretch overflow-hidden rounded-[min(var(--round-panel),14px)] border border-line bg-field">
        <code ref={words} translate="no" className="min-w-0 flex-1 self-center py-2.5 pl-4 font-mono text-[15px] leading-snug wrap-anywhere select-all">
          {text.split(' ').map((word, index) => <Fragment key={index}>{index > 0 && ' '}<span className="inline-block max-w-full">{word}</span></Fragment>)}
        </code>
        <button type="button" aria-label={label} title={label} onClick={() => void copy()}
          className={classes('m-1 ml-2 grid min-h-11 min-w-11 shrink-0 place-items-center rounded-[min(var(--round-panel),10px)] px-3 font-semibold transition-colors focus-visible:-outline-offset-3', copied ? 'text-known' : 'bg-soft hover:bg-soft-strong')}>
          <span aria-hidden="true" className={classes('col-start-1 row-start-1 flex items-center gap-2 transition-[opacity,scale] duration-200', copied && 'scale-75 opacity-0')}>
            <Icon name="copy" size={20} /><span className="max-sm:hidden">Copy</span>
          </span>
          <span aria-hidden="true" className={classes('col-start-1 row-start-1 flex items-center gap-2 transition-[opacity,scale] duration-200', !copied && 'scale-75 opacity-0')}>
            <Icon name="check" size={20} /><span className="max-sm:hidden">Copied</span>
          </span>
        </button>
      </div>
      <p role="status" className={answer === 'refused' ? 'mt-1.5 text-[15px] text-pretty text-warn' : 'sr-only'}>
        {copied && 'Copied'}
        {answer === 'refused' && `Copying is not allowed here. The text is selected, so press ${COPY_KEYS}, or hold it on a touch screen.`}
      </p>
    </div>
  )
}
