import { classes, useStoryLanguage } from '@/ui'
import { partsOfTelling } from './passages'

/** Text to read, with what is said out loud standing out. */
export const Told = ({ text, className }: { text: string; className?: string }) => (
  <p lang={useStoryLanguage()} className={classes('text-read whitespace-pre-line', className)}>
    {partsOfTelling(text).map((part, index) => (part.kind === 'spoken' ? <span key={index} className="font-semibold">{part.text}</span> : part.text))}
  </p>
)
