import type { KeyboardEvent, Ref, TextareaHTMLAttributes } from 'react'
import { classes } from './classes'
import { useStoryLanguage } from './StoryLanguage'

type EditableTextProps = {
  /** Says what the text is, for screen readers. */
  label: string
  value: string
  onChange: (value: string) => void
  /** Enter leaves the field instead of starting a new line. */
  singleLine?: boolean
  /** The same text in pieces, each in a colour of its own. */
  ink?: { text: string; colour: string | undefined }[]
  ref?: Ref<HTMLTextAreaElement>
} & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'aria-label'>

/** Text that looks like text until it is touched, and takes the font of whatever surrounds it. */
export function EditableText({
  label,
  value,
  onChange,
  singleLine = false,
  ink,
  className,
  onKeyDown,
  placeholder = label,
  ...rest
}: EditableTextProps) {
  const language = useStoryLanguage()
  const leaveOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event)
    if (singleLine && event.key === 'Enter' && !event.defaultPrevented) {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  return (
    <div lang={value ? language : undefined} className={classes('growing with-room', className)} data-text={value || placeholder}>
      <textarea
        rows={1}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(singleLine ? event.target.value.replace(/\s*\n\s*/g, ' ') : event.target.value)}
        onKeyDown={leaveOnEnter}
        className={classes('-mx-1.5 rounded-[min(var(--round-panel),8px)] bg-transparent px-1.5 transition-colors placeholder:underline placeholder:decoration-dashed placeholder:decoration-1 placeholder:underline-offset-4 hover:bg-soft focus:bg-soft focus:outline-2 focus:outline-offset-0',
          ink ? 'text-transparent caret-ink' : 'text-inherit')}
        {...rest}
      />
      {ink && <span aria-hidden="true" className="ink">{ink.map(({ text, colour }, index) => <span key={index} style={{ color: colour }}>{text}</span>)}</span>}
    </div>
  )
}
