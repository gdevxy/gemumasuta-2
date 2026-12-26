import type { Game, Line, PersonDraft } from '@/api/contract'
import { Sheet } from '@/features/play/Sheet'
import { EditableText, Portrait } from '@/ui'
import { replaceAt } from '@/ui/lists'

interface Props {
  person: PersonDraft
  game: Game
  /** Without it, everything is shown only. */
  onChange?: (person: PersonDraft) => void
}

const Lines = ({ title, lines, onChange }: { title: string; lines: Line[]; onChange?: (lines: Line[]) => void }) => lines.length === 0 ? null : (
  <section className="grid gap-3">
    <h4 className="font-display text-heading">{title}</h4>
    <dl className="grid gap-4">
      {lines.map((line, index) => (
        <div key={index}>
          <dt className="font-bold">{line.topic}</dt>
          <dd className="text-lg whitespace-pre-line">
            {onChange
              ? <EditableText label={`Their exact words: ${line.topic}`} value={line.say} onChange={(say) => onChange(replaceAt(lines, index, { ...line, say }))} />
              : `"${line.say}"`}
          </dd>
          {line.how && <dd className="text-known">{line.how}</dd>}
        </div>
      ))}
    </dl>
  </section>
)

const hasNumbers = ({ sheet, skills, attacks, gear }: PersonDraft) =>
  skills.length > 0 || attacks.length > 0 || gear.trim() !== '' || Object.values(sheet).some((value) => value.trim())

/** A whole person that nobody has kept yet. */
export function PersonPreview({ person, game, onChange }: Props) {
  const { name, role, group } = person
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 wrap-anywhere">
      <header className="flex items-center gap-4">
        <Portrait person={person} className="h-28 w-[84px] shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className={onChange ? 'sr-only' : 'font-display text-title'}>{name || 'Somebody'}</h3>
          {onChange && <EditableText singleLine label="Name" value={name} onChange={(next) => onChange({ ...person, name: next })} className="font-display text-title" />}
          {onChange
            ? <EditableText singleLine label="Role" value={role} onChange={(next) => onChange({ ...person, role: next })} className="text-mute" />
            : <p className="text-mute">{role}</p>}
          {group && <p className="text-mute">There are several of them</p>}
        </div>
      </header>
      <PersonDetails person={person} game={game} onChange={onChange} />
    </div>
  )
}

/** Everything about a person apart from their name and role. */
export function PersonDetails({ person, game, onChange }: Props) {
  const { look, voice, hello, wants, fears, never, ask, push } = person
  const truths = [
    { label: 'Wants', text: wants },
    { label: 'Fears', text: fears },
    { label: 'Never says', text: never },
  ].filter(({ text }) => text.trim())
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 wrap-anywhere">
      {onChange
        ? <EditableText label="The first thing they say" value={hello} onChange={(next) => onChange({ ...person, hello: next })} className="font-display text-quote" />
        : hello && <p className="font-display text-quote">"{hello}"</p>}
      {(look || voice) && (
        <div className="grid gap-2 text-lg">
          {look && <p>{look}</p>}
          {voice && <p className="text-known">{voice}</p>}
        </div>
      )}
      {truths.length > 0 && (
        <dl className="grid gap-3">
          {truths.map(({ label, text }) => (
            <div key={label}>
              <dt className="text-mute">{label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      )}
      <Lines title="If they ask about" lines={ask} onChange={onChange && ((next) => onChange({ ...person, ask: next }))} />
      <Lines title="When it gets serious" lines={push} onChange={onChange && ((next) => onChange({ ...person, push: next }))} />
      {hasNumbers(person) && <Sheet game={game} person={person} level={4} />}
    </div>
  )
}
