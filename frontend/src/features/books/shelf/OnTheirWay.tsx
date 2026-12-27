import { useState } from 'react'
import { Button, Dialog, GameFace, Icon, type IconName } from '@/ui'
import { type Parcel, type Stage, useSending } from '../sending'
import { sizeText, timeText } from '../words'
import { ChooseFiles } from './ChooseFiles'

type Sending = ReturnType<typeof useSending>['sending']

const STAGES: Record<Stage, { icon: IconName; text: string }> = {
  waiting: { icon: 'hourglass', text: 'Next in line' },
  reading: { icon: 'look', text: 'Looking through the file' },
  sending: { icon: 'upload', text: 'On its way' },
  closing: { icon: 'hourglass', text: 'Finding its place on the shelf' },
  offline: { icon: 'alert', text: 'No connection. It goes on by itself.' },
  paused: { icon: 'pause', text: 'Paused' },
  refused: { icon: 'alert', text: "This didn't work" },
  file: { icon: 'alert', text: 'Choose the file again to go on' },
  elsewhere: { icon: 'outside', text: 'On its way in another window' },
}

const PAUSES: Stage[] = ['waiting', 'reading', 'sending', 'offline']
const MOVES: Stage[] = ['reading', 'sending', 'closing']

function Card({ parcel: { key, words, size, stage, progress, secondsLeft, why }, sending, onPutAway }: { parcel: Parcel; sending: Sending; onPutAway: () => void }) {
  const { icon, text } = STAGES[stage]
  const isSending = stage === 'sending' || stage === 'offline' || stage === 'paused'
  const percent = Math.floor(progress * 100)
  return (
    <GameFace game={words.game}>
      <article aria-label={words.title} className="relative overflow-hidden rounded-panel bg-panel px-4 pt-3.5 pb-4.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-64">
            <h3 lang={words.language ?? undefined} className="font-display text-heading wrap-anywhere">{words.title}</h3>
            <p className="mt-0.5 flex min-h-6 items-center gap-2 text-mute">
              <span className={stage === 'refused' || stage === 'file' || stage === 'offline' ? 'text-warn' : ''}><Icon name={icon} size={18} /></span>
              <span role="status">{stage === 'file' || stage === 'refused' ? (why ?? text) : text}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {PAUSES.includes(stage) && <Button icon="pause" onClick={() => sending.pause(key)} aria-label={`Pause ${words.title}`}>Pause</Button>}
            {stage === 'offline' && <Button onClick={() => sending.goOn(key)}>Try now</Button>}
            {stage === 'paused' && <Button look="go" onClick={() => sending.goOn(key)}>Go on</Button>}
            {stage === 'refused' && <Button onClick={() => sending.goOn(key)}>Try again</Button>}
            {stage === 'file' && <ChooseFiles several={false} icon="upload" look="go" onFiles={([file]) => file && void sending.bring(key, file)}>Choose the file</ChooseFiles>}
            {stage !== 'elsewhere' && stage !== 'closing' && <Button onClick={onPutAway} aria-label={`Don't add it: ${words.title}`}>Don't add it</Button>}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-4 text-[15px] text-mute tabular-nums">
          <div role="progressbar" aria-label={`${words.title}, ${text}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 flex-1 overflow-hidden rounded-full bg-soft-strong">
            {stage === 'closing'
              ? <span className="block h-full w-1/4 animate-[working_.9s_ease-in-out_infinite_alternate] rounded-full bg-accent" />
              : <span className={`block h-full rounded-full transition-[width] duration-300 ${MOVES.includes(stage) ? 'bg-accent' : 'bg-mute'}`} style={{ width: `${progress * 100}%` }} />}
          </div>
          <span className="shrink-0">{isSending ? `${sizeText(progress * size)} of ${sizeText(size)}` : sizeText(size)}</span>
          {stage === 'sending' && secondsLeft !== null && <span className="shrink-0 max-sm:hidden">{timeText(secondsLeft)}</span>}
        </div>
      </article>
    </GameFace>
  )
}

export function OnTheirWay({ parcels, sending }: { parcels: Parcel[]; sending: Sending }) {
  const [leaving, setLeaving] = useState<Parcel | null>(null)
  if (parcels.length === 0) return null
  return (
    <section aria-labelledby="on-their-way" className="mb-12">
      <h2 id="on-their-way" className="font-display text-title">On their way</h2>
      <p className="mt-1 mb-4 text-pretty text-mute">You can go on with something else. They keep coming on every page of Gemumasuta.</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">{parcels.map((parcel) => <Card key={parcel.key} parcel={parcel} sending={sending} onPutAway={() => setLeaving(parcel)} />)}</div>
      {leaving && (
        <Dialog open onClose={() => setLeaving(null)} title={`Don't add ${leaving.words.title}?`}
          actions={<><Button look="go" onClick={() => { void sending.drop(leaving.key); setLeaving(null) }}>Don't add it</Button><Button onClick={() => setLeaving(null)}>Keep going</Button></>}>
          <p>What has arrived so far is thrown away. Your own file stays where it is.</p>
        </Dialog>
      )}
    </section>
  )
}
