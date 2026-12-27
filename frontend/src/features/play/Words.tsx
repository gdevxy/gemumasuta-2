import { useEffect, useRef } from 'react'
import type { CueDraft } from '@/api/contract'
import { Told } from '@/speech'
import { Button, classes, StoryText } from '@/ui'
import { titleOf } from './evening'
import { scrollMotion } from './motion'

export const Spoken = ({ say, how, who }: { say: string; how: string; who?: string }) => (
  <div className="mt-3.5">
    {who && <b className="block text-[17px]">{who}</b>}
    <p className="text-read">"<StoryText>{say}</StoryText>"</p>
    {how && <p className="mt-1 text-[16.5px] leading-snug text-known"><StoryText>{how}</StoryText></p>}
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
}

/** Words for something nobody prepared. */
export const Words = ({ cue, kept = false, fresh = false, busy = false, onKeep, onThrowAway }: Props) => {
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    if (fresh) card.current?.scrollIntoView({ block: 'nearest', behavior: scrollMotion() })
  }, [fresh])

  return (
    <article ref={card} aria-label={titleOf(cue)}
      className={classes('scroll-mt-20 scroll-mb-4 rounded-panel border-t-4 border-known bg-panel px-5 py-5', fresh && 'animate-[rise_.3s]', kept && 'opacity-85')}>
      <h3 className="mb-2 font-display text-heading">{titleOf(cue)}</h3>
      <Told text={cue.read} />
      {cue.lines.map((line, index) => <Spoken key={index} {...line} />)}
      {cue.note && <p className="mt-3.5 text-[16.5px] leading-snug text-mute"><b className="text-ink">Only for you:</b> <StoryText>{cue.note}</StoryText></p>}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        {kept
          ? <b className="text-known">It happened.</b>
          : <>
            <Button look="go" disabled={busy} onClick={onKeep}>It happened</Button>
            <Button disabled={busy} onClick={onThrowAway}>Not this</Button>
          </>}
      </div>
    </article>
  )
}
