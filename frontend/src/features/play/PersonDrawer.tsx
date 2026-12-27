import type { FormEvent } from 'react'
import { useAssistant } from '@/api/assistant'
import type { Game, Id, Line, Person } from '@/api/contract'
import { usePersonEditor } from '@/editing'
import { PageButton, Truth } from '@/features/books/Truth'
import { Busy, Button, Disclosure, Drawer, ErrorNote, type IconName, Portrait, SectionTitle, StoryText, TextField, useToast } from '@/ui'
import { Truths } from '@/writing/Truths'
import { Sheet } from './Sheet'
import type { Replies } from './useReplies'
import { Spoken } from './Words'

const Lines = ({ icon, title, lines }: { icon: IconName; title: string; lines: Line[] }) => lines.length === 0 ? null : (
  <section className="mt-7">
    <SectionTitle as="h3" icon={icon} className="mb-2.5 font-display text-heading">{title}</SectionTitle>
    <div className="grid gap-1.5">
      {lines.map((line, index) => (
        <Disclosure key={`${index}${line.topic}`} title={<StoryText>{line.topic}</StoryText>} className="bg-soft!"><Spoken say={line.say} how={line.how} /></Disclosure>
      ))}
    </div>
  </section>
)

const Ask = ({ person, replies, onKeep }: { person: Person; replies: Replies; onKeep: (line: Line) => void }) => {
  const helpless = useAssistant().data?.available === false
  const thinking = replies.thinking?.personId === person.id ? replies.thinking : null
  const failed = replies.failed?.personId === person.id ? replies.failed : null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void replies.ask(person.id)
  }
  if (helpless) return null
  return (
    <section aria-label="They ask something else" className="mt-3 grid gap-2">
      <form onSubmit={submit} className="flex items-start gap-2">
        <TextField label="They ask something else" hideLabel placeholder="They ask something else" autoComplete="off" className="flex-1"
          value={replies.typedFor(person.id)} onChange={(text) => replies.type(person.id, text)} />
        <Button type="submit" look="go">Answer</Button>
      </form>
      {thinking && <Busy what={`${person.name} is thinking`} startedAt={thinking.startedAt} onStop={replies.stop} />}
      {failed && <ErrorNote error={failed.error} title="No answer this time" onRetry={() => void replies.ask(person.id)} />}
      {replies.linesOf(person.id).map((line, index) => (
        <article key={index} className="animate-[rise_.3s] rounded-panel border-t-4 border-known bg-soft px-4.5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4"><h4 className="font-bold"><StoryText>{line.topic}</StoryText></h4><Truth kind="MADE_UP" /></div>
          <Spoken say={line.say} how={line.how} />
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button look="go" onClick={() => onKeep(line)}>They said it</Button>
            <Button onClick={() => replies.drop(person.id, line)}>Not this</Button>
          </div>
        </article>
      ))}
    </section>
  )
}

const Cover = ({ person }: { person: Person }) => (
  <div className="relative">
    <Portrait person={person} className="h-[clamp(220px,40dvh,380px)] w-full" />
    <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-sheet to-transparent" />
  </div>
)

const Contents = ({ person: known, campaignId, game, replies }: Omit<Props, 'onClose' | 'person'> & { person: Person }) => {
  const editor = usePersonEditor(campaignId, known)
  const toast = useToast()
  const person = editor.value
  const keep = (line: Line) => {
    editor.change((current) => ({ ask: [line, ...current.ask] }))
    replies.drop(person.id, line)
    toast('Remembered as something they say')
  }
  return (
    <>
      {person.role && <p className="mb-3 text-mute"><StoryText>{person.role}</StoryText></p>}
      {person.source && <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-mute"><PageButton page={person.source} words={person.name} title={person.name} />{person.source.book}</p>}
      {person.look && <p className="text-read"><StoryText>{person.look}</StoryText></p>}
      {person.voice && <p className="mt-2 text-known"><StoryText>{person.voice}</StoryText></p>}
      {person.hello && <p className="mt-4 font-display text-quote">"<StoryText>{person.hello}</StoryText>"</p>}
      <Truths person={person} className="mt-6" />
      <Lines icon="talk" title="If they ask about" lines={person.ask} />
      <Ask person={person} replies={replies} onKeep={keep} />
      <Lines icon="flame" title="If it gets serious" lines={person.push} />
      <Sheet game={game} person={person} />
    </>
  )
}

interface Props { person: Person | undefined; campaignId: Id; game: Game; replies: Replies; onClose: () => void }

/** Everything a person says, and their numbers, beside whatever is on screen. */
export const PersonDrawer = ({ person, onClose, ...rest }: Props) => (
  <Drawer open={person !== undefined} onClose={onClose} title={person?.name ?? ''} cover={person && <Cover person={person} />}>
    {person && <Contents key={person.id} person={person} {...rest} />}
  </Drawer>
)
