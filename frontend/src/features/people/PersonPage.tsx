import { useNavigate, useParams } from 'react-router'
import type { Id, Line, Person } from '@/api/contract'
import { useRemovePerson } from '@/api/world'
import { useStory } from '@/app/story'
import { usePersonEditor, useRemoval } from '@/editing'
import { PageButton } from '@/features/books/Truth'
import { ALONE, Backdrop, Button, ButtonLink, CheckRow, classes, EditableText, EmptyState, EntryList, Icon, type IconName, SectionTitle } from '@/ui'
import { TRUTHS } from '@/writing/behind'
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
        <Backdrop tone="quiet" />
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
    <main className="gutter flex-1 pt-6 pb-20 wrap-anywhere">
      <Backdrop tone="quiet" />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-[4vw] gap-y-8 lg:grid-cols-[minmax(280px,400px)_minmax(0,1fr)]">
        <PortraitStudio campaignId={campaignId} person={person} save={flush} />
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10">
          <header>
            <h1 className="sr-only">{person.name || 'Somebody'}</h1>
            <EditableText singleLine label="Name" value={person.name} onChange={(name) => change({ name })} className="font-display text-hero" />
            <EditableText singleLine label="Role" placeholder="Who are they in this story?" value={person.role} onChange={(role) => change({ role })} className="mt-1 text-xl" />
            <div className="mt-2 -ml-1.5 w-fit">
              <CheckRow checked={person.group} onChange={(group) => change({ group })}>
                There are several of them
              </CheckRow>
            </div>
            {person.source && (
              <p className="mt-3 flex w-fit flex-wrap items-center gap-x-3 gap-y-2 rounded-[min(var(--round-panel),18px)] bg-panel px-3 py-2.5 text-mute">
                <PageButton page={person.source} words={stored.name} title={stored.name} />
                <span>From your book {person.source.book}</span>
              </p>
            )}
          </header>

          <section className="grid gap-4 rounded-panel bg-panel p-5 sm:p-7">
            <h2 className="sr-only">First impression</h2>
            <EditableText label="What they look like" value={person.look} onChange={(look) => change({ look })} className="text-read" />
            <EditableText label="How they sound" value={person.voice} onChange={(voice) => change({ voice })} className="text-lg text-known" />
            <EditableText label="The first thing they say" value={person.hello} onChange={(hello) => change({ hello })} className="font-display text-quote" />
          </section>

          <section>
            <SectionTitle icon="unseen">Behind the face</SectionTitle>
            <p className="mt-1 mb-3 text-mute">For you alone. It decides what they do when your players surprise you.</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {TRUTHS.map(({ key, label, field, icon, look }) => (
                <div key={key} className={classes('rounded-panel bg-panel p-5 last:sm:col-span-2', ALONE)}>
                  <h3 className="mb-1 flex items-center gap-2 text-mute"><Icon name={icon} size={19} />{label}</h3>
                  <EditableText label={field} value={person[key]} onChange={(text) => change({ [key]: text })} className={classes('text-lg', look)} />
                </div>
              ))}
            </div>
          </section>

          <Lines
            icon="talk"
            title="If they ask about"
            lines={person.ask}
            onChange={(ask) => change({ ask })}
            topic="The subject"
            add="Add a subject"
          />
          <Lines
            icon="flame"
            title="When it gets serious"
            lines={person.push}
            onChange={(push) => change({ push })}
            topic="What the players do"
            add="Add a turn"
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

function Lines({
  icon,
  title,
  lines,
  onChange,
  topic,
  add,
}: {
  icon: IconName
  title: string
  lines: Line[]
  onChange: (lines: Line[]) => void
  topic: string
  add: string
}) {
  return (
    <section>
      <SectionTitle icon={icon} className="mb-3 font-display text-title">{title}</SectionTitle>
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
