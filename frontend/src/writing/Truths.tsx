import type { PersonDraft } from '@/api/contract'
import { ALONE, classes, Icon, StoryText } from '@/ui'
import { truthsOf } from './behind'

/** What they want and what they hide, to know before they open their mouth. */
export function Truths({ person, className }: { person: PersonDraft; className?: string }) {
  const truths = truthsOf(person)
  if (truths.length === 0) return null
  return (
    <ul aria-label="For you alone" className={classes('grid gap-2.5 rounded-panel px-4 py-3.5', ALONE, className)}>
      {truths.map(({ key, label, icon, look }) => (
        <li key={key} className={classes('flex items-start gap-3 leading-snug', look)}>
          <span className={classes('mt-px', !look && 'text-mute')}><Icon name={icon} /></span>
          <span className="min-w-0"><span className="font-bold">{label}:</span> <StoryText>{person[key]}</StoryText></span>
        </li>
      ))}
    </ul>
  )
}
