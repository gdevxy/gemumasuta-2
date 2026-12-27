import { type FormEvent, useState } from 'react'
import { useAssistant } from '@/api/assistant'
import { useFromBook } from '@/api/fromBooks'
import { hasStatus } from '@/api/client'
import type { Person, PersonDraft } from '@/api/contract'
import { useAddPerson } from '@/api/world'
import { KeysLink } from '@/app/KeysLink'
import { useStory } from '@/app/story'
import { Busy, Button, ButtonLink, Drawer, ErrorNote, Icon, Portrait, StoryText, TextField } from '@/ui'
import { forgetInTab, useKeptInTab } from '@/ui/useKeptInTab'
import { useWritingHelp } from '@/writing/WritingHelp'
import type { Somebody } from '../atHand'
import { PageButton, Truth } from '../Truth'
import { AddToFight } from './AddToFight'
import { PersonForm } from './PersonForm'

interface Props {
  somebody: Somebody
  onClose: () => void
  /** Closes everything that covers the story as well. */
  onLeave: () => void
}

const alike = (one: string, other: string) => one.trim().toLocaleLowerCase() === other.trim().toLocaleLowerCase()

/** Somebody from a book, filled in to be looked at and changed. The story has them only once the GM keeps them. */
export default function BringPerson({ somebody, onClose, onLeave }: Props) {
  const { bookId, book, page, printed } = somebody
  const { world } = useStory()
  const [kept, setKept] = useState<Person | undefined>(() => world.people.find(({ source, name }) => source?.bookId === bookId && source.page === page && alike(name, somebody.name)))
  const [isNew, setIsNew] = useState(false)
  return (
    <Drawer open onClose={onClose} title={kept ? kept.name || 'Somebody' : 'Bring into the story'}>
      <p className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2.5 text-mute"><PageButton page={{ bookId, book, page, printed }} words={somebody.name} title={somebody.name || null} /><span>{book}</span></p>
      {kept
        ? <InTheStory person={kept} isNew={isNew} onLeave={onLeave} onAgain={() => setKept(undefined)} />
        : <FillIn somebody={somebody} onClose={onClose} onKept={(person) => { setIsNew(true); setKept(person) }} />}
    </Drawer>
  )
}

const InTheStory = ({ person, isNew, onLeave, onAgain }: { person: Person; isNew: boolean; onLeave: () => void; onAgain: () => void }) => {
  const { world } = useStory()
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
      <div className="flex items-center gap-4">
        <Portrait person={person} className="h-28 w-[84px] shrink-0" />
        <div className="min-w-0">
          <p role="status" aria-live="polite" className="flex items-center gap-2 font-display text-heading text-known"><Icon name="check" />{isNew ? 'Now in your story' : 'Already in your story'}</p>
          <p className="mt-1 text-mute"><StoryText>{person.role}</StoryText></p>
        </div>
      </div>
      <AddToFight person={person} />
      <div className="flex flex-wrap gap-2.5">
        <ButtonLink to={`/campaigns/${world.campaign.id}/people/${person.id}`} icon="person" onClick={onLeave}>Open {person.name || 'them'}</ButtonLink>
        {!isNew && <Button onClick={onAgain}>Bring another one</Button>}
      </div>
    </div>
  )
}

const NOBODY: PersonDraft = {
  name: '', role: '', group: false, wants: '', fears: '', look: '', voice: '', hello: '', ask: [], push: [], never: '', sheet: {}, skills: [], attacks: [], gear: '',
}

function FillIn({ somebody, onClose, onKept }: { somebody: Somebody; onClose: () => void; onKept: (person: Person) => void }) {
  const { name: known, ...source } = somebody
  const { world, game } = useStory()
  const campaignId = world.campaign.id
  const { available, reason } = useWritingHelp()
  const withoutKey = useAssistant().data?.available === false
  const [name, setName] = useState(known)
  /** What the GM changed stays when this is closed by mistake. */
  const place = `bring-${campaignId}-${source.bookId}-${source.page}-${known}`
  const [changed, setChanged] = useKeptInTab<PersonDraft | null>(place, null)
  const found = useFromBook({ campaignId, bookId: source.bookId, page: source.page, name }, available && changed === null)
  const addPerson = useAddPerson(campaignId)
  const person = changed ?? (found.isFetching ? undefined : found.data)
  const byHand = () => setChanged({ ...NOBODY, name })

  const keep = (draft: PersonDraft) => addPerson.mutate({ ...draft, source }, {
    onSuccess: (added) => {
      forgetInTab(place)
      onKept(added)
    },
  })

  if (found.isFetching && !changed) return <Reading onStop={onClose} />
  if (!person) {
    if (found.error) return <NotFound key={name} error={found.error} name={name} onName={(next) => { if (next === name) void found.refetch(); else setName(next) }} onByHand={byHand} />
    return (
      <div className="grid justify-items-start gap-5">
        <p className="max-w-[52ch] text-lg text-pretty">
          {withoutKey ? <>With a key of your own, somebody from a book is filled in for you, numbers and all. <KeysLink>Add a key in My AI</KeysLink>, or fill them in yourself with the page at hand.</> : reason}
        </p>
        {reason && <Button look="go" icon="pen" onClick={byHand}>Fill them in myself</Button>}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
      {found.data && <div className="-mt-3 grid gap-3 text-mute">
        <p className="flex flex-wrap items-center gap-x-3"><Truth kind="MADE_UP" /><span>What the page leaves open, such as what they say</span></p>
        <p className="text-pretty">Change whatever you like, and compare the numbers that matter.</p>
      </div>}
      <PersonForm person={person} game={game} onChange={setChanged} />
      {addPerson.isError && <ErrorNote error={addPerson.error} title="Not kept yet" className="bg-soft!" />}
      <div className="sticky bottom-0 -mx-5 flex flex-wrap gap-2.5 border-t border-line bg-sheet px-5 py-3.5 sm:-mx-7 sm:px-7">
        <Button look="go" icon="check" disabled={addPerson.isPending || person.name.trim() === ''} onClick={() => keep(person)}>Keep {person.name.trim() || 'them'}</Button>
        <Button onClick={() => { forgetInTab(place); onClose() }}>Leave them in the book</Button>
      </div>
    </div>
  )
}

const Reading = ({ onStop }: { onStop: () => void }) => {
  const [startedAt] = useState(() => Date.now())
  return <Busy what="Reading the page" hint="They will be ready to look at in a moment." startedAt={startedAt} onStop={onStop} />
}

/** Several can stand on one page, or none. A name helps, and otherwise there is always the pen. */
const NotFound = ({ error, name, onName, onByHand }: { error: unknown; name: string; onName: (name: string) => void; onByHand: () => void }) => {
  const [typed, setTyped] = useState(name)
  const isUnclear = hasStatus(error, 422)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onName(typed.trim())
  }
  if (hasStatus(error, 404)) {
    return (
      <div className="grid justify-items-start gap-5">
        <p className="text-lg text-pretty">Filling them in for you isn't possible just now. You can still do it yourself, with the page at hand.</p>
        <Button look="go" icon="pen" onClick={onByHand}>Fill them in myself</Button>
      </div>
    )
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <ErrorNote error={error} title={isUnclear ? 'Who is it?' : 'The page was not read'} className="bg-soft!" onRetry={isUnclear || hasStatus(error, 429) ? undefined : () => onName(name)} />
      {isUnclear && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2.5">
          <TextField label="What the page calls them" value={typed} onChange={setTyped} autoComplete="off" className="flex-1 basis-60" />
          <Button type="submit" look="go" disabled={typed.trim() === ''}>Look again</Button>
        </form>
      )}
      <Button icon="pen" className="justify-self-start" onClick={onByHand}>Fill them in myself</Button>
    </div>
  )
}
