import type { Id, Person } from '@/api/contract'
import { Disclosure, Portrait, SectionTitle, StoryText } from '@/ui'

const Card = ({ person, voice, onOpen }: { person: Person; voice?: string; onOpen: () => void }) => (
  <button type="button" onClick={onOpen} style={{ borderColor: voice }}
    className="grid w-full border-r-6 border-transparent grid-cols-[74px_minmax(0,1fr)] items-center gap-3.5 overflow-hidden rounded-panel bg-panel text-left leading-tight hover:bg-sheet">
    <Portrait person={person} className="h-21 w-full" />
    <span className="min-w-0 py-2 pr-3">
      <b className="mb-1 block font-display text-(length:--size-name)">{person.name}</b>
      <span className="line-clamp-3 text-[16px]">{person.wants ? <>Wants: <StoryText>{person.wants}</StoryText></> : <StoryText>{person.role}</StoryText>}</span>
    </span>
  </button>
)

interface Props { voices: ReadonlyMap<string, string>; here: Person[]; elsewhere: Person[]; onOpen: (personId: Id) => void }

export const WhosHere = ({ voices, here, elsewhere, onOpen }: Props) => (
  <section>
    <SectionTitle icon="people" className="near-title">Who's here</SectionTitle>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
      {here.length === 0 && <p className="rounded-panel bg-panel px-4 py-3 text-mute">Nobody you know.</p>}
      {here.map((person) => <Card key={person.id} person={person} voice={voices.get(person.id)} onOpen={() => onOpen(person.id)} />)}
      {elsewhere.length > 0 && (
        <Disclosure title="Someone else turns up">
          <ul className="-mx-2">
            {elsewhere.map((person) => (
              <li key={person.id}>
                <button type="button" onClick={() => onOpen(person.id)} className="flex min-h-12 w-full items-center gap-3 px-2 text-left font-semibold hover:bg-soft">
                  <Portrait person={person} className="h-10 w-9 shrink-0" />{person.name}
                </button>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
    </div>
  </section>
)

/** The same people within reach of a thumb, for narrow screens. */
export const PeopleStrip = ({ voices, here, onOpen }: Omit<Props, 'elsewhere'>) => here.length === 0 ? null : (
  <ul aria-label="Who's here" className="mb-3 flex gap-1.5 overflow-x-auto md:hidden">
    {here.map((person) => (
      <li key={person.id} className="shrink-0">
        <button type="button" onClick={() => onOpen(person.id)} style={{ borderColor: voices.get(person.id) }}
          className="flex min-h-12 items-center gap-2.5 border-b-4 border-transparent overflow-hidden rounded-panel bg-panel pr-4 font-bold">
          <Portrait person={person} className="h-12 w-11" />{person.name}
        </button>
      </li>
    ))}
  </ul>
)
