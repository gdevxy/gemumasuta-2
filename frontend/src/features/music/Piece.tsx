import { type FormEvent, useState } from 'react'
import type { Track } from '@/api/contract'
import { Button, classes, Icon, IconButton, StoryText, TextField } from '@/ui'
import { useMusicAtHand } from './atHand'
import { readLink } from './links'
import { ProviderMark } from './ProviderMark'
import { Searches } from './Searches'
import { Sleeve } from './Sleeve'

export const wordsFor = ({ title, by }: Pick<Track, 'title' | 'by'>) => [title, by].filter(Boolean).join(' ')

const NOT_A_LINK = 'Copy the whole address of the page. It begins with https://'

function PasteAddress({ track, onLink }: { track: Track; onLink: (link: string) => void }) {
  const [text, setText] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  const keep = (pasted: string) => {
    const link = readLink(pasted)
    setIsWrong(!link)
    if (link) onLink(link.address)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    keep(text)
  }
  return (
    <form onSubmit={submit} className="flex items-start gap-1.5">
      <TextField hideLabel autoFocus label={`Address of ${track.title}`} placeholder="https://" inputMode="url" autoComplete="off" value={text} className="flex-1" error={isWrong ? NOT_A_LINK : undefined}
        onChange={setText} onPaste={(event) => {
          const pasted = event.clipboardData.getData('text')
          if (text || !readLink(pasted)) return
          event.preventDefault()
          keep(pasted)
        }} />
      <Button type="submit" disabled={!text.trim()} className="min-h-12 px-4">Keep</Button>
    </form>
  )
}

function Face({ track, others }: { track: Track; others: Track[] }) {
  const { playing, play, stop } = useMusicAtHand()
  const link = readLink(track.link)
  const isPlaying = playing?.id === track.id
  const sleeve = <Sleeve track={track} turning={isPlaying} className="size-15" />
  if (!link) return sleeve
  const badge = 'absolute -right-1.5 -bottom-1.5 grid size-7 place-items-center rounded-full bg-ink text-ground shadow-[0_2px_8px_rgb(0_0_0/.4)] transition-transform group-hover:scale-112'
  if (!link.player) {
    return (
      <a href={link.address} target="_blank" rel="noreferrer" aria-label={`Open ${track.title} at ${link.host}`} title={`Open it at ${link.host}`} className="group relative block shrink-0">
        {sleeve}<span className={badge}><Icon name="outside" size={16} /></span>
      </a>
    )
  }
  return (
    <button type="button" onClick={() => (isPlaying ? stop() : play(track, others))} aria-label={`${isPlaying ? 'Stop' : 'Play'} ${track.title}`} title={isPlaying ? 'Stop' : `Play it from ${link.player.by}`} className="group relative block shrink-0">
      {sleeve}<span className={classes(badge, isPlaying && 'bg-accent! text-on-accent!')}><Icon name={isPlaying ? 'stop' : 'play'} size={16} /></span>
    </button>
  )
}

interface Props {
  track: Track
  /** What can be changed to while it plays. */
  others: Track[]
  onLink: (link: string) => void
  onChange?: () => void
  onRemove?: () => void
}

/** One piece of music: what it is, why it fits, and the shortest way to hear it. */
export function Piece({ track, others, onLink, onChange, onRemove }: Props) {
  const [pasting, setPasting] = useState(false)
  const link = readLink(track.link)
  return (
    <li className="grid gap-2.5 rounded-[min(var(--round-panel),16px)] bg-panel p-3">
      <div className="flex items-start gap-3.5">
        <Face track={track} others={others} />
        <div className="min-w-0 flex-1 py-0.5 leading-snug [overflow-wrap:anywhere]">
          <p className="font-bold">{track.title}</p>
          {(track.by || link) && (
            <p className="flex items-center gap-1.5 text-[15px] text-mute">
              {link?.player && <><ProviderMark of={link.player.by} className="size-4" /><span className="sr-only">{link.player.by}</span></>}
              <span className="min-w-0">{track.by || (link?.player?.by ?? link?.host)}</span>
            </p>
          )}
          {track.why && <p className="mt-1 text-[15px] text-pretty"><StoryText>{track.why}</StoryText></p>}
        </div>
        {(onChange ?? onRemove) && (
          <div className="-mt-1 -mr-1.5 grid shrink-0">
            {onChange && <IconButton icon="pen" label={`Change ${track.title}`} onClick={onChange} />}
            {onRemove && <IconButton icon="remove" label={`Remove ${track.title}`} onClick={onRemove} />}
          </div>
        )}
      </div>
      {!link && (pasting
        ? <PasteAddress track={track} onLink={(address) => { setPasting(false); onLink(address) }} />
        : (
          <div className="flex flex-wrap items-center gap-1">
            <Searches words={wordsFor(track)} />
            <Button className="min-h-11 flex-1 px-3 py-1.5 text-[15px]" onClick={() => setPasting(true)} aria-label={`Paste the address of ${track.title}`}>Paste the address</Button>
          </div>
        ))}
    </li>
  )
}
