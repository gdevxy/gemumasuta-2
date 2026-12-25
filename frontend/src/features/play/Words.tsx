import { useEffect, useRef } from 'react'
import type { CueDraft } from '@/api/contract'
import { Button, classes } from '@/ui'

export const Spoken = ({ say, how, who }: { say: string; how: string; who?: string }) => (
  <div className="mt-3.5">
    {who && <b className="block text-[17px]">{who}</b>}
    <p className="text-read">"{say}"</p>
    {how && <p className="mt-1 text-[16.5px] leading-snug text-known">{how}</p>}
  </div>
)

interface Props {
  cue: CueDraft
  kept?: boolean
  /** Brings the words on screen when they arrive. */
  fresh?: boolean
  busy?: boolean
  onKeep: () => void
  onThrowAway: () => void
  onAnother?: () => void
}

/** Words for something nobody prepared. */
export const Words = ({ cue, kept = false, fresh = false, busy = false, onKeep, onThrowAway, onAnother }: Props) => {
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    if (fresh) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [fresh])

  return (
    <article ref={card} aria-label={cue.prompt}
      className={classes('scroll-mt-20 scroll-mb-4 rounded-panel border-t-4 border-known bg-panel px-5 py-5', fresh && 'animate-[rise_.3s]', kept && 'opacity-85')}>
      <h3 className="mb-2 font-display text-heading">{cue.prompt}</h3>
      <p className="text-read whitespace-pre-line">{cue.read}</p>
      {cue.lines.map((line, index) => <Spoken key={index} {...line} />)}
      {cue.note && <p className="mt-3.5 text-[16.5px] leading-snug text-mute"><b className="text-ink">Only for you:</b> {cue.note}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        {kept
          ? <b className="text-known">It happened.</b>
          : <>
            <Button look="go" disabled={busy} onClick={onKeep}>It happened</Button>
            {onAnother && <Button disabled={busy} onClick={onAnother}>Another one</Button>}
            <Button disabled={busy} onClick={onThrowAway}>Not this</Button>
          </>}
      </div>
    </article>
  )
}
