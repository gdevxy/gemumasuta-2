import { useEffect, useId, useState } from 'react'
import type { Game, GameKey, PersonDraft, SheetField } from '@/api/contract'
import { useCombatProfile } from '@/api/ruleset'
import { initiativeText, trackText } from '@/features/play/Sheet'
import { classes, EditableText, EntryList, ErrorNote, SectionTitle, Select } from '@/ui'

export function Sheet({ game, person, onChange }: { game: Game; person: PersonDraft; onChange: (patch: Partial<PersonDraft>) => void }) {
  const setField = (key: string, text: string) => {
    const others = Object.fromEntries(Object.entries(person.sheet).filter(([name]) => name !== key))
    onChange({ sheet: text === '' ? others : { ...others, [key]: text } })
  }
  return (
    <section className="grid gap-8">
      <div>
        <SectionTitle icon="dice">Sheet</SectionTitle>
        {!game.checkedAgainstRulebook && <p className="mt-1 text-mute">The numbers here haven't been compared with the rulebook yet, so keep the book at hand.</p>}
        <div className="mt-4 grid gap-6">
          {game.sheet.map(({ label, fields }) => (
            <fieldset key={label}>
              <legend className="mb-2 font-display text-heading">{label}</legend>
              <div className={classes('grid grid-cols-2 gap-1.5', fields.length % 5 === 0 ? 'sm:grid-cols-5' : 'sm:grid-cols-4')}>
                {fields.map((field) => (
                  <SheetInput key={field.key} field={field} value={person.sheet[field.key] ?? ''} onChange={(text) => setField(field.key, text)} />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </div>

      <InAFight game={game.key} sheet={person.sheet} />

      <div>
        <h3 className="mb-2 font-display text-heading">Skills</h3>
        <EntryList items={person.skills} onChange={(skills) => onChange({ skills })} blank={{ name: '', level: '' }} entryName="Skill" addLabel="Add a skill">
          {(skill, edit) => (
            <div className="grid gap-x-5 gap-y-1 sm:grid-cols-2">
              <EditableText singleLine label="Good at" value={skill.name} onChange={(name) => edit({ ...skill, name })} className="font-bold" />
              <EditableText singleLine label="How good" value={skill.level} onChange={(level) => edit({ ...skill, level })} />
            </div>
          )}
        </EntryList>
      </div>

      <div>
        <h3 className="mb-2 font-display text-heading">Attacks</h3>
        <EntryList items={person.attacks} onChange={(attacks) => onChange({ attacks })} blank={{ name: '', effect: '' }} entryName="Attack" addLabel="Add an attack">
          {(attack, edit) => (
            <div className="grid gap-x-5 gap-y-1 sm:grid-cols-2">
              <EditableText singleLine label="With what" value={attack.name} onChange={(name) => edit({ ...attack, name })} className="font-bold" />
              <EditableText singleLine label="What it does" value={attack.effect} onChange={(effect) => edit({ ...attack, effect })} />
            </div>
          )}
        </EntryList>
      </div>

      <div className="rounded-panel bg-panel p-5">
        <h3 className="mb-1 font-display text-heading">Carries</h3>
        <EditableText label="What they carry" value={person.gear} onChange={(gear) => onChange({ gear })} />
      </div>
    </section>
  )
}

const CELL = 'grid min-w-0 content-between gap-1 rounded-[min(var(--round-panel),12px)] bg-panel px-3.5 pt-2.5 pb-2 focus-within:outline-3 focus-within:outline-(--focus)'

function SheetInput({ field, value, onChange }: { field: SheetField; value: string; onChange: (value: string) => void }) {
  const id = useId()
  const label = (
    <label htmlFor={id} className="text-[15px] leading-tight text-mute">
      {field.label}
    </label>
  )
  if (field.kind === 'CHOICE') {
    return (
      <div className={`${CELL} col-span-2`}>
        {label}
        <Select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="bg-transparent text-lg font-bold outline-none">
          <option value="">Not decided</option>
          {field.options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </Select>
      </div>
    )
  }
  if (field.kind === 'TEXT') {
    return (
      <div className={`${CELL} col-span-2`}>
        {label}
        <input id={id} value={value} onChange={(event) => onChange(event.target.value)} className="min-h-11 w-full bg-transparent text-lg font-bold outline-none" />
      </div>
    )
  }
  const mayBeNegative = (field.least ?? 0) < 0
  return (
    <div className={CELL}>
      {label}
      <input
        id={id}
        inputMode={mayBeNegative ? 'text' : 'numeric'}
        maxLength={3}
        placeholder="-"
        value={value}
        onChange={(event) => onChange(mayBeNegative ? event.target.value.replace(/(?!^-)\D/g, '') : event.target.value.replace(/\D/g, ''))}
        className="min-h-11 w-full bg-transparent font-display text-[31px] outline-none"
      />
    </div>
  )
}

const PAUSE = 400

function useSettled<T>(value: T): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PAUSE)
    return () => clearTimeout(timer)
  }, [value])
  return settled
}

function InAFight({ game, sheet }: { game: GameKey; sheet: Record<string, string> }) {
  const { data: profile, error, refetch } = useCombatProfile(game, useSettled(sheet))
  if (error) return <ErrorNote error={error} title="The numbers for a fight are missing" onRetry={() => void refetch()} />
  if (!profile) return null
  const { initiative, numbers, tracks } = profile
  return (
    <div>
      <SectionTitle as="h3" icon="swords" className="mb-2 font-display text-heading">What that means in a fight</SectionTitle>
      <dl className="grid gap-x-8 rounded-panel bg-panel px-5 py-2 sm:grid-cols-2">
        {initiative && <Number label="Initiative" value={initiativeText(initiative)} />}
        {numbers.map(({ label, value }) => (
          <Number key={label} label={label} value={value} />
        ))}
        {tracks.map((track) => <Number key={track.key} label={track.label} value={trackText(track)} />)}
      </dl>
    </div>
  )
}

function Number({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-0">
      <dt className="text-mute">{label}</dt>
      <dd className="text-right font-bold">{value}</dd>
    </div>
  )
}
