import { useState, type FormEvent } from 'react'
import type { Fight } from '@/api/contract'
import { Told } from '@/speech'
import { ALONE, Button, Dialog, Disclosure, StoryText, TextField } from '@/ui'

const Passage = ({ title, text, open = false }: { title: string; text: string; open?: boolean }) => text.trim() === '' ? null : (
  <Disclosure title={title} icon="voice" defaultOpen={open}><Told text={text} className="read-out" /></Disclosure>
)

interface Props { fight: Fight | null; round: number; onEnd: (ending: string) => Promise<unknown> }

export const Texts = ({ fight, round, onEnd }: Props) => {
  const [ending, setEnding] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const begun = round > 1

  const end = async (event: FormEvent) => {
    event.preventDefault()
    setSending(true)
    await onEnd(ending?.trim() ?? '')
    setSending(false)
  }

  return (
    <section aria-label="Words for this fight" className="grid min-w-0 items-start gap-2.5 lg:grid-cols-2">
      <div className="grid gap-2.5">
        <Passage key={`begin-${begun}`} title="Read to begin" text={fight?.begin ?? ''} open={!begun} />
        <Passage key={`twist-${begun}`} title="Something changes" text={fight?.twist ?? ''} open={begun} />
        {fight?.plan.trim() && <Disclosure title="How they fight" icon="unseen" className={ALONE}><p className="whitespace-pre-line"><StoryText>{fight.plan}</StoryText></p></Disclosure>}
      </div>
      <div className="grid gap-2.5">
        {fight?.endings.map(({ when, text }, index) => (
          <Disclosure key={index} icon="voice" title={<StoryText>{when}</StoryText>}>
            <Told text={text} className="read-out" />
            <Button look="go" className="mt-4" onClick={() => setEnding(when)}>It ends like this</Button>
          </Disclosure>
        ))}
        <Button className="justify-self-start bg-panel!" onClick={() => setEnding('')}>It ends another way</Button>
      </div>
      <Dialog open={ending !== null} onClose={() => setEnding(null)} title="The fight is over?">
        <form onSubmit={(event) => void end(event)} className="grid gap-4">
          <TextField label="How did it end?" value={ending ?? ''} onChange={setEnding} autoComplete="off" autoFocus hint="Kept for afterwards. The table screen says goodbye by itself." />
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" look="go" disabled={sending}>End the fight</Button>
            <Button onClick={() => setEnding(null)}>Not yet</Button>
          </div>
        </form>
      </Dialog>
    </section>
  )
}
