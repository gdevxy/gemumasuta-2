import type { Game, PersonDraft } from '@/api/contract'
import { Sheet } from '@/features/people/Sheet'
import { ALONE, CheckRow, classes, EditableText, Icon, Portrait } from '@/ui'
import { TRUTHS } from '@/writing/behind'
import { Lines } from '@/writing/PersonPreview'

/** Everything about somebody nobody has kept yet, all of it to be changed. */
export function PersonForm({ person, game, onChange }: { person: PersonDraft; game: Game; onChange: (person: PersonDraft) => void }) {
  const change = (patch: Partial<PersonDraft>) => onChange({ ...person, ...patch })
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7 wrap-anywhere">
      <header className="flex items-center gap-4">
        <Portrait person={person} className="h-28 w-[84px] shrink-0" />
        <div className="min-w-0 flex-1">
          <EditableText singleLine label="Name" value={person.name} onChange={(name) => change({ name })} className="font-display text-title" />
          <EditableText singleLine label="Role" placeholder="Who are they in this story?" value={person.role} onChange={(role) => change({ role })} className="mt-1.5 text-lg" />
          <div className="mt-1 -ml-1.5 w-fit"><CheckRow checked={person.group} onChange={(group) => change({ group })}>There are several of them</CheckRow></div>
        </div>
      </header>
      <section className="grid gap-3 rounded-panel bg-soft p-5">
        <h3 className="sr-only">First impression</h3>
        <EditableText label="What they look like" value={person.look} onChange={(look) => change({ look })} className="text-lg" />
        <EditableText label="How they sound" value={person.voice} onChange={(voice) => change({ voice })} className="text-lg text-known" />
        <EditableText label="The first thing they say" value={person.hello} onChange={(hello) => change({ hello })} className="font-display text-heading" />
      </section>
      <section className={classes('grid gap-3 rounded-panel p-5', ALONE)}>
        <h3 className="sr-only">Behind the face</h3>
        {TRUTHS.map(({ key, label, field, icon, look }) => (
          <div key={key}>
            <h4 className="flex items-center gap-2 text-[15px] text-mute"><Icon name={icon} size={18} />{label}</h4>
            <EditableText label={field} value={person[key]} onChange={(text) => change({ [key]: text })} className={classes('text-lg', look)} />
          </div>
        ))}
      </section>
      <Lines icon="talk" title="If they ask about" lines={person.ask} onChange={(ask) => change({ ask })} />
      <Lines icon="flame" title="When it gets serious" lines={person.push} onChange={(push) => change({ push })} />
      <Sheet game={game} person={person} onChange={change} />
    </div>
  )
}
