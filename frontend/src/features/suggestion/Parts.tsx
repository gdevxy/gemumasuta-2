import type { ReactNode } from 'react'
import type { Game, Id, PersonDraft, SceneDraft, Secret, SuggestedParts } from '@/api/contract'
import { Button, Disclosure, EditableText, IconButton, Portrait, StoryText } from '@/ui'
import { PersonPreview } from '@/writing/PersonPreview'
import { ScenePreview } from '@/writing/ScenePreview'
import type { Reading } from './model'

type SuggestedPerson = PersonDraft & { id: Id }
type PlacedScene = { scene: SceneDraft; place: number }

export interface Editing {
  game: Game
  /** Everybody and everything a scene can refer to. */
  people: { id: Id; name: string }[]
  secrets: Secret[]
  added: Reading['added']
  onPerson: (person: SuggestedPerson) => void
  onScene: (place: number, scene: SceneDraft) => void
  onLeaveOut: <Kind extends keyof Reading['left']>(what: Kind, which: Reading['left'][Kind][number], name: string) => void
}

const New = () => <span className="ml-2.5 inline-block rounded-control bg-known px-2.5 align-middle font-text text-[15px] leading-6 font-bold text-sheet">New</span>

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="mb-3 font-display text-title">{title}</h2>
    {children}
  </section>
)

const Summary = ({ name, line, isNew }: { name: string; line: string; isNew: boolean }) => (
  <span className="block wrap-anywhere">
    {name}{isNew && <New />}
    {line && <span className="block text-base font-normal text-mute"><StoryText>{line}</StoryText></span>}
  </span>
)

export function People({ title, people, editing }: { title: string; people: SuggestedPerson[]; editing: Editing }) {
  if (people.length === 0) return null
  return (
    <Section title={title}>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {people.map((person) => {
          const isNew = editing.added.people.includes(person.id)
          const name = person.name || 'Somebody'
          return (
            <li key={person.id} data-added={isNew || undefined} className="scroll-mt-6">
              <Disclosure defaultOpen={isNew} title={
                <span className="flex items-center gap-3.5">
                  <Portrait person={person} className="h-13 w-[42px] shrink-0" />
                  <Summary name={name} line={person.role} isNew={isNew} />
                </span>
              }>
                <div className="grid grid-cols-[minmax(0,1fr)] gap-7 pt-2">
                  <PersonPreview person={person} game={editing.game} onChange={(next) => editing.onPerson({ ...next, id: person.id })} />
                  <LeaveOut name={person.name || 'this person'} onClick={() => editing.onLeaveOut('people', person.id, name)} />
                </div>
              </Disclosure>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

const LeaveOut = ({ name, onClick }: { name: string; onClick: () => void }) => (
  <Button icon="remove" className="max-w-full justify-self-start" onClick={onClick}>
    <span className="min-w-0">Leave {name} out</span>
  </Button>
)

export function Secrets({ secrets, editing }: { secrets: Secret[]; editing: Editing }) {
  if (secrets.length === 0) return null
  return (
    <Section title="What only you know">
      <ul className="rounded-panel bg-panel">
        {secrets.map(({ id, text }, index) => {
          const isNew = editing.added.secrets.includes(id)
          return (
            <li key={id} data-added={isNew || undefined} className="flex scroll-mt-6 items-start gap-2 border-b border-line py-1.5 pr-1.5 pl-5 last:border-0">
              <p className="min-w-0 flex-1 py-2 text-lg"><StoryText>{text}</StoryText>{isNew && <New />}</p>
              <IconButton icon="remove" label={`Leave secret ${index + 1} out`} onClick={() => editing.onLeaveOut('secrets', id, 'Secret')} />
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

type Session = NonNullable<SuggestedParts['session']>

const Passage = ({ title, value, onChange }: { title: string; value: string; onChange: (value: string) => void }) => (
  <div className="rounded-panel bg-panel p-5 sm:p-6">
    <h3 className="mb-2 font-display text-heading">{title}</h3>
    <EditableText label={title} value={value} onChange={onChange} className="text-read" />
  </div>
)

/** What is read aloud before the first scene, and what happens by itself. */
export function SessionWords({ session, titled, onChange }: { session: Session; titled: boolean; onChange: (patch: Partial<Session>) => void }) {
  const { title, recap, opening, timeline } = session
  return (
    <Section title={titled ? 'The first evening' : 'The evening'}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
        {titled && (
          <div className="rounded-panel bg-panel p-5 sm:p-6">
            <EditableText singleLine label="Title of the session" value={title} onChange={(next) => onChange({ title: next })} className="font-display text-title" />
          </div>
        )}
        {recap && <Passage title="Last time" value={recap} onChange={(next) => onChange({ recap: next })} />}
        <Passage title="How the evening opens" value={opening} onChange={(next) => onChange({ opening: next })} />
        {timeline.length > 0 && (
          <div className="rounded-panel bg-panel p-5 sm:p-6">
            <h3 className="mb-2 font-display text-heading">If they do nothing</h3>
            <ol>
              {timeline.map(({ at, what }, index) => (
                <li key={index} className="flex items-baseline gap-4 py-1.5">
                  <b className="max-w-1/2 min-w-14 shrink-0 font-display text-[21px]">{at}</b>
                  <span className="min-w-0"><StoryText>{what}</StoryText></span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </Section>
  )
}

export function Scenes({ scenes, editing }: { scenes: PlacedScene[]; editing: Editing }) {
  if (scenes.length === 0) return null
  return (
    <Section title="Scenes">
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {scenes.map(({ scene, place }) => {
          const isNew = editing.added.scenes.includes(place)
          const name = scene.name || 'Untitled scene'
          return (
            <li key={place} data-added={isNew || undefined} className="scroll-mt-6">
              <Disclosure defaultOpen={isNew} title={<Summary name={name} line={scene.place} isNew={isNew} />}>
                <div className="grid grid-cols-[minmax(0,1fr)] gap-7 pt-2">
                  <ScenePreview scene={scene} people={editing.people} secrets={editing.secrets} onChange={(next) => editing.onScene(place, next)} />
                  <LeaveOut name={scene.name || 'this scene'} onClick={() => editing.onLeaveOut('scenes', place, name)} />
                </div>
              </Disclosure>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

/** The scene that the whole suggestion is about, so it cannot be left out. */
export const SubjectScene = ({ scene, place, editing }: PlacedScene & { editing: Editing }) => (
  <article className="rounded-panel bg-panel p-5 sm:p-7">
    <ScenePreview scene={scene} people={editing.people} secrets={editing.secrets} onChange={(next) => editing.onScene(place, next)} />
  </article>
)
