import type { ReactNode } from 'react'
import type { SceneDraft } from '@/api/contract'
import { minutesToRead } from '@/features/play/evening'
import { classes, Icon, type IconName } from '@/ui'

const minutesText = (minutes: number) => `${Math.floor(minutes) || ''}${minutes % 1 ? '½' : ''} min`

const Fact = ({ icon, className, children }: { icon: IconName; className?: string; children: ReactNode }) => (
  <li className={classes('inline-flex items-center gap-1.5 whitespace-nowrap', className)}><Icon name={icon} size={17} />{children}</li>
)

export const FightReady = ({ className }: { className?: string }) => (
  <span className={classes('inline-flex min-h-8 items-center gap-1.5 rounded-control bg-foe px-3 text-[15px] font-bold whitespace-nowrap text-on-foe', className)}>
    <Icon name="swords" size={17} />Fight ready
  </span>
)

/** What a scene holds, at a glance. */
export function SceneFacts({ scene, className }: { scene: SceneDraft; className?: string }) {
  const { readAloud, secrets } = scene
  const written = readAloud.some((paragraph) => paragraph.trim())
  return (
    <ul aria-label="At a glance" className={classes('flex flex-wrap gap-x-3.5 gap-y-1 text-[15px] font-semibold', className)}>
      {written
        ? <Fact icon="voice"><span className="sr-only">To read aloud: </span>{minutesText(minutesToRead(readAloud))}</Fact>
        : <Fact icon="alert" className="text-warn">Nothing to read yet</Fact>}
      {secrets.length > 0 && <Fact icon="lock">{secrets.length === 1 ? '1 secret' : `${secrets.length} secrets`}</Fact>}
    </ul>
  )
}
