import type { FormEvent } from 'react'
import { Busy, Button, Dialog, ErrorNote, Icon, StoryText, TextArea } from '@/ui'
import { useWritingHelp } from '@/writing/WritingHelp'
import { ideasFor, type Setting } from './ideas'
import { wordsFor } from './Piece'
import type { Pieces } from './pieces'
import { Searches } from './Searches'
import { Sleeve } from './Sleeve'
import type { OpenIdea, useIdeas } from './useIdeas'

const LONGEST_WISH = 1000

const ForFights = () => <span className="mt-1.5 inline-flex items-center gap-1.5 text-[15px] font-semibold text-mute"><Icon name="swords" size={17} />For a fight</span>

const Idea = ({ idea, keepLabel, isFull, onKeep, onSkip }: { idea: OpenIdea; keepLabel: string; isFull: boolean; onKeep: () => void; onSkip: () => void }) => (
  <li className="grid gap-3 rounded-[min(var(--round-panel),16px)] bg-soft p-3.5">
    <div className="flex items-start gap-3.5">
      <Sleeve track={idea} className="size-15" />
      <div className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">
        <p className="text-lg font-bold">{idea.title}</p>
        <p className="text-[15px] text-mute">{idea.by}</p>
        <p className="mt-1 text-pretty"><StoryText>{idea.why}</StoryText></p>
        {idea.during === 'FIGHT' && <ForFights />}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-1.5">
      <Searches words={wordsFor(idea)} />
      <Button look="go" className="min-h-11 flex-1 px-4 py-1.5" disabled={isFull} onClick={onKeep} aria-label={`${keepLabel}: ${idea.title}`}>{keepLabel}</Button>
      <Button look="quiet" className="min-h-11 px-3 py-1.5" onClick={onSkip} aria-label={`Skip ${idea.title}`}>Skip</Button>
    </div>
  </li>
)

interface Props {
  title: string
  ideas: ReturnType<typeof useIdeas>
  setting: Setting
  pieces: Pieces
  keepLabel: string
  onClose: () => void
}

/** Music somebody else thought of, and words to go looking with, so that nobody ever stands there without any. */
export function FindMusic({ title, ideas, setting, pieces, keepLabel, onClose }: Props) {
  const { available, reason } = useWritingHelp()
  const { open, wish, setWish, startedAt, error, find, stop, decide } = ideas
  const isBusy = startedAt !== null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void find()
  }
  return (
    <Dialog wide open onClose={onClose} title={title} actions={<Button onClick={onClose}>Done</Button>}>
      <div className="grid gap-7">
        {available || isBusy || open.length > 0 ? (
          <div className="grid gap-4">
            <form onSubmit={submit} className="grid gap-3">
              <TextArea label="What should it be like, if you know?" placeholder="Slow, uneasy, no singing" rows={1} maxLength={LONGEST_WISH} value={wish} onChange={setWish} disabled={isBusy} />
              {!isBusy && available && <Button type="submit" icon="companion" look={open.length > 0 ? 'plain' : 'go'} className="justify-self-start">{open.length > 0 ? 'Find something else' : 'Find music'}</Button>}
            </form>
            {isBusy && <Busy what="Listening for something that fits" startedAt={startedAt} onStop={stop} hint="Stopping loses nothing." />}
            {error !== null && !isBusy && <ErrorNote className="bg-soft!" error={error} title="No music was found" onRetry={() => void find()} />}
            {open.length > 0 && !isBusy && (
              <>
                <ul aria-label="Music that could fit" className="grid gap-2 sm:grid-cols-2">
                  {open.map((idea) => (
                    <Idea key={idea.id} idea={idea} keepLabel={keepLabel} isFull={pieces.isFull} onSkip={() => decide(idea.id)}
                      onKeep={() => { pieces.add({ title: idea.title, by: idea.by, why: idea.why, during: idea.during, link: null }); decide(idea.id) }} />
                  ))}
                </ul>
                <p className="text-[15px] text-pretty text-mute">{pieces.isFull ? 'There is no room for more music here. Remove a piece first.' : 'An AI thought of these, so listen before you count on one.'}</p>
              </>
            )}
          </div>
        ) : reason && <p className="text-pretty text-mute">{reason}</p>}
        <section aria-labelledby="look-around">
          <h3 id="look-around" className="font-display text-heading">Or look around yourself</h3>
          <p className="mt-1 mb-3 text-pretty text-mute">Words that usually lead somewhere good. When you like something, copy its address and add it as a piece.</p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {ideasFor(setting).map(({ words, during }) => (
              <li key={words} className="flex items-center gap-2.5 rounded-[min(var(--round-panel),14px)] bg-soft/60 py-1.5 pr-1.5 pl-3.5">
                {during === 'FIGHT' && <span className="text-mute"><Icon name="swords" size={18} /><span className="sr-only">For a fight: </span></span>}
                <span lang="en" className="min-w-0 flex-1 leading-tight font-semibold">{words}</span>
                <Searches words={words} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
  )
}
