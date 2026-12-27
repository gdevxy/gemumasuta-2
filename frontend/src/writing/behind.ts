import type { PersonDraft } from '@/api/contract'
import type { IconName } from '@/ui'

interface Truth { key: 'wants' | 'fears' | 'never'; label: string; field: string; icon: IconName; look?: string }

/** What is behind a face, for the game master alone. */
export const TRUTHS: readonly Truth[] = [
  { key: 'wants', label: 'Wants', field: 'What they want', icon: 'heart' },
  { key: 'fears', label: 'Fears', field: 'What they fear', icon: 'ghost' },
  { key: 'never', label: 'Never says', field: 'What they never say', icon: 'unsaid', look: 'text-warn' },
]

export const truthsOf = (person: PersonDraft) => TRUTHS.filter(({ key }) => person[key].trim())
