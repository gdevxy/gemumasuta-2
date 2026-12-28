import type { Scene } from '@/api/contract'
import { scrollMotion } from '@/features/play/motion'
import { classes, Icon, type IconName } from '@/ui'

interface Part { id: string; name: string; icon: IconName; count: number }

const written = (texts: string[]) => texts.filter((text) => text.trim()).length

const partsOf = ({ readAloud, lookCloser, notes, moments, people, secrets, fight, music }: Scene): Part[] => [
  { id: 'read-aloud', name: 'Read aloud', icon: 'voice', count: written(readAloud) },
  { id: 'look-closer', name: 'If they look closer', icon: 'look', count: lookCloser.length },
  { id: 'notes', name: 'Your notes', icon: 'unseen', count: notes.length },
  { id: 'moments', name: 'To buy yourself time', icon: 'hourglass', count: moments.length },
  { id: 'people', name: "Who's here", icon: 'people', count: people.length },
  { id: 'secrets', name: 'What can come out', icon: 'lock', count: secrets.length },
  ...(music ? [{ id: 'music', name: 'Music', icon: 'music' as const, count: music.length }] : []),
  { id: 'fight', name: 'The fight', icon: 'swords', count: fight ? 1 : 0 },
]

const goTo = (id: string) => {
  const part = document.getElementById(id)
  part?.focus({ preventScroll: true })
  part?.scrollIntoView({ block: 'start', behavior: scrollMotion() })
}

/** What this scene has, what it still lacks, and the way there. */
export const Contents = ({ scene }: { scene: Scene }) => (
  <nav aria-label="In this scene" className="-mx-1 mb-6 overflow-x-auto p-1 [scrollbar-width:thin]">
    <ul className="flex gap-1.5 lg:flex-wrap">
      {partsOf(scene).map(({ id, name, icon, count }) => (
        <li key={id} className="shrink-0">
          <button type="button" onClick={() => goTo(id)}
            className={classes('flex min-h-11 items-center gap-2 rounded-control bg-panel px-3.5 font-semibold transition-colors hover:bg-sheet', count === 0 && 'text-mute')}>
            <Icon name={icon} size={19} />{name}
            {count === 0
              ? <span className="text-[14px] font-normal">empty</span>
              : id !== 'fight' && <span className="min-w-6 rounded-control bg-soft px-1.5 text-center text-[14px] leading-6 tabular-nums">{count}</span>}
          </button>
        </li>
      ))}
    </ul>
  </nav>
)
