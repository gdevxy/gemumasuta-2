import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import type { Id, Line, Person } from '@/api/contract'
import { useRemovePerson } from '@/api/world'
import { useStory } from '@/app/story'
import { usePersonEditor, useRemoval } from '@/editing'
import { Backdrop, Button, ButtonLink, EditableText, EmptyState, EntryList } from '@/ui'
import { PortraitStudio } from './PortraitStudio'
import { Sheet } from './Sheet'

export function PersonPage() {
  const { personId } = useParams()
  const { world } = useStory()
  const { isRemoved } = useRemoval()
  const person = world.people.find(({ id }) => id === personId)

  if (!person || isRemoved(person.id)) {
    return (
      <main className="gutter py-20">
        <Backdrop mood="STREET" tone="quiet" />
        <EmptyState title="Nobody here by that name" action={<ButtonLink to={`/campaigns/${world.campaign.id}/people`}>To everyone</ButtonLink>} />
      </main>
    )
  }
  return <PersonEditor key={person.id} campaignId={world.campaign.id} person={person} />
}

const BLANK_LINE: Line = { topic: '', say: '', how: '' }

function PersonEditor({ campaignId, person: stored }: { campaignId: Id; person: Person }) {
  const { value: person, change, flush } = usePersonEditor(campaignId, stored)
  const { game } = useStory()
  const removePerson = useRemovePerson(campaignId)
  const { remove } = useRemoval()
  const navigate = useNavigate()
  const everyone = `/campaigns/${campaignId}/people`

  const removeThis = async () => {
    await flush()
    remove({ id: person.id, message: `${person.name || 'Person'} removed`, commit: () => removePerson.mutateAsync(person.id) })
    void navigate(everyone)
  }

  return (
    <main className="gutter flex-1 pt-6 pb-20">
      <Backdrop mood="STREET" tone="quiet" />
      <div className="grid items-start gap-x-[4vw] gap-y-8 lg:grid-cols-[minmax(280px,400px)_minmax(0,1fr)]">
        <PortraitStudio campaignId={campaignId} person={person} beforePainting={flush} />
        <div className="grid min-w-0 gap-10">
          <header>
            <h1 className="sr-only">{person.name || 'Somebody'}</h1>
            <EditableText singleLine label="Name" value={person.name} onChange={(name) => change({ name })} className="font-display text-hero" />
            <EditableText singleLine label="Role" placeholder="Who are they in this story?" value={person.role} onChange={(role) => change({ role })} className="mt-1 text-xl" />
            <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-3 text-mute">
              <input type="checkbox" className="size-5 accent-(--accent)" checked={person.group} onChange={(event) => change({ group: event.target.checked })} />
              There are several of them
            </label>
          </header>

          <section className="grid gap-4 rounded-panel bg-panel p-5 sm:p-7">
            <h2 className="sr-only">First impression</h2>
            <EditableText label="What they look like" value={person.look} onChange={(look) => change({ look })} className="text-read" />
            <EditableText label="How they sound" value={person.voice} onChange={(voice) => change({ voice })} className="text-lg text-known" />
            <EditableText label="The first thing they say" value={person.hello} onChange={(hello) => change({ hello })} className="font-display text-quote" />
          </section>

          <section>
            <h2 className="mb-3 font-display text-title">Behind the face</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Truth label="Wants">
                <EditableText label="What they want" value={person.wants} onChange={(wants) => change({ wants })} className="text-lg" />
              </Truth>
              <Truth label="Fears">
                <EditableText label="What they fear" value={person.fears} onChange={(fears) => change({ fears })} className="text-lg" />
              </Truth>
              <Truth label="Never says" className="sm:col-span-2">
                <EditableText label="What they never say" value={person.never} onChange={(never) => change({ never })} className="text-lg text-warn" />
              </Truth>
            </div>
          </section>

          <Lines
            title="If they ask about"
            lines={person.ask}
            onChange={(ask) => change({ ask })}
            topic="The subject"
            add="Another subject"
          />
          <Lines
            title="When it gets serious"
            lines={person.push}
            onChange={(push) => change({ push })}
            topic="What the players do"
            add="Another turn"
          />

          <Sheet game={game} person={person} onChange={change} />

          <footer className="flex flex-wrap gap-2.5">
            <ButtonLink to={everyone} look="go">
              Back to everyone
            </ButtonLink>
            <Button icon="remove" className="sm:ml-auto" onClick={() => void removeThis()}>
              Remove {person.name || 'this person'}
            </Button>
          </footer>
        </div>
      </div>
    </main>
  )
}

function Truth({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={`rounded-panel bg-panel p-5 ${className ?? ''}`}>
      <h3 className="mb-1 text-mute">{label}</h3>
      {children}
    </div>
  )
}

function Lines({
  title,
  lines,
  onChange,
  topic,
  add,
}: {
  title: string
  lines: Line[]
  onChange: (lines: Line[]) => void
  topic: string
  add: string
}) {
  return (
    <section>
      <h2 className="mb-3 font-display text-title">{title}</h2>
      <EntryList items={lines} onChange={onChange} blank={BLANK_LINE} entryName="Line" addLabel={add}>
        {(line, edit) => (
          <>
            <EditableText singleLine label={topic} value={line.topic} onChange={(text) => edit({ ...line, topic: text })} className="font-bold" />
            <EditableText label="Their exact words" value={line.say} onChange={(say) => edit({ ...line, say })} className="text-read" />
            <EditableText label="How they say it" value={line.how} onChange={(how) => edit({ ...line, how })} className="text-known" />
          </>
        )}
      </EntryList>
    </section>
  )
}
