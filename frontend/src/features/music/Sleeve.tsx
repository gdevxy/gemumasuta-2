import type { Track } from '@/api/contract'
import { classes, pick, useFace } from '@/ui'
import './music.css'

/** Every piece has a face of its own, and keeps it. */
export const Sleeve = ({ track, turning = false, className = 'size-16' }: { track: Pick<Track, 'title' | 'during'>; turning?: boolean; className?: string }) => {
  const { Art, calm, fight } = useFace().sleeve
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" data-turning={turning || undefined} className={classes('sleeve shrink-0 rounded-[min(var(--round-panel),12px)]', className)}>
      <Art colours={track.during === 'FIGHT' ? fight : pick(calm, track.title)} />
    </svg>
  )
}
