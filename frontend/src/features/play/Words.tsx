import { useEffect, useRef } from 'react'
import type { CueDraft } from '@/api/contract'
import { Told } from '@/speech'
import { ALONE, Button, classes, Disclosure, Icon, StoryText } from '@/ui'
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

/** Words for something nobody prepared. Once it happened they fold up, so that the next surprise is within reach. */
export const Words = ({ cue, kept = false, fresh = false, busy = false, onKeep, onThrowAway }: Props) => {
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    if (fresh) card.current?.scrollIntoView({ block: 'nearest', behavior: scrollMotion() })
  }, [fresh])

  const words = (
    <>
      <Told text={cue.read} />
      {cue.lines.map((line, index) => <Spoken key={index} {...line} />)}
      {cue.note && (
        <p className={classes('mt-3.5 flex items-start gap-2.5 rounded-panel px-3.5 py-2.5 text-[16.5px] leading-snug', ALONE)}>
          <span className="text-mute"><Icon name="unseen" size={20} /></span>
          <span className="min-w-0"><b>Only for you:</b> <StoryText>{cue.note}</StoryText></span>
        </p>
      )}
    </>
  )
  if (kept) {
    return (
      <article aria-label={titleOf(cue)}>
        <Disclosure title={(
          <span className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-3 leading-snug">
            <span className="text-known"><Icon name="check" /></span>
            <span><StoryText>{titleOf(cue)}</StoryText> <span className="ml-1 text-[15px] whitespace-nowrap text-known">It happened.</span></span>
            <span className="col-start-2 line-clamp-1 text-base font-normal text-mute group-open:hidden"><StoryText>{cue.read}</StoryText></span>
          </span>
        )}>{words}</Disclosure>
      </article>
    )
  }
  return (
    <article ref={card} aria-label={titleOf(cue)}
      className={classes('scroll-mt-20 scroll-mb-4 rounded-panel border-t-4 border-known bg-panel px-5 py-5', fresh && 'animate-[rise_.3s]')}>
      <h3 className="mb-2 font-display text-heading">{titleOf(cue)}</h3>
      {words}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <Button look="go" icon="check" disabled={busy} onClick={onKeep}>It happened</Button>
        <Button disabled={busy} onClick={onThrowAway}>Not this</Button>
      </div>
    </article>
  )
}
