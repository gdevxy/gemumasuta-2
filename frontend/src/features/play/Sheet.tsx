import type { CombatProfile, Game, Person } from '@/api/contract'
import { useCombatProfile } from '@/api/ruleset'

export const Facts = ({ facts }: { facts: { label: string; value: string }[] }) => facts.length === 0 ? null : (
  <dl className="mt-3 grid">
    {facts.map(({ label, value }, index) => (
      <div key={index} className="flex justify-between gap-5 border-b border-line py-2">
        <dt className="text-mute">{label}</dt>
        <dd className="text-right font-bold">{value}</dd>
      </div>
    ))}
  </dl>
)

export const initiativeText = ({ base, dice }: { base: number; dice: number }) => (dice > 0 ? `${base} + ${dice}D6` : `${base}`)

const trackText = ({ levels }: CombatProfile['tracks'][number]) => {
  const names = levels.filter(Boolean)
  return names.length > 0 ? names.join(', ') : `${levels.length} boxes`
}

export const factsOfProfile = ({ tracks, initiative, numbers }: CombatProfile) => [
  ...(initiative ? [{ label: 'Initiative', value: initiativeText(initiative) }] : []),
  ...numbers,
  ...tracks.map((track) => ({ label: track.label, value: trackText(track) })),
]

export const factsOfAttacks = (attacks: Person['attacks']) => attacks.map(({ name, effect }) => ({ label: name, value: effect }))

const Section = ({ section, sheet }: { section: Game['sheet'][number]; sheet: Person['sheet'] }) => {
  const filled = section.fields.filter(({ key }) => sheet[key]?.trim())
  const numbers = filled.filter(({ kind }) => kind === 'NUMBER')
  const words = filled.filter(({ kind }) => kind !== 'NUMBER')
  if (filled.length === 0) return null
  return (
    <section className="mt-5">
      <h4 className="mb-2 font-bold text-mute">{section.label}</h4>
      {numbers.length > 0 && (
        <dl className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1">
          {numbers.map(({ key, label }) => (
            <div key={key} className="flex flex-col-reverse rounded-[min(var(--round-panel),12px)] bg-soft px-3 py-2.5">
              <dt className="text-[15px] leading-tight text-mute">{label}</dt>
              <dd className="font-display text-[30px]">{sheet[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      <Facts facts={words.map(({ key, label }) => ({ label, value: sheet[key] ?? '' }))} />
    </section>
  )
}

export const Sheet = ({ game, person }: { game: Game; person: Person }) => {
  const profile = useCombatProfile(game.key, person.sheet)
  return (
    <section>
      <h3 className="mt-8 font-display text-heading">In a fight</h3>
      <Facts facts={[...(profile.data ? factsOfProfile(profile.data) : []), ...factsOfAttacks(person.attacks)]} />
      <h3 className="mt-8 font-display text-heading">Sheet</h3>
      {game.sheet.map((section) => <Section key={section.label} section={section} sheet={person.sheet} />)}
      {person.skills.length > 0 && (
        <section className="mt-5">
          <h4 className="font-bold text-mute">Skills</h4>
          <Facts facts={person.skills.map(({ name, level }) => ({ label: name, value: level }))} />
        </section>
      )}
      {person.gear && (
        <section className="mt-5">
          <h4 className="font-bold text-mute">Carries</h4>
          <p className="mt-2 whitespace-pre-line">{person.gear}</p>
        </section>
      )}
      {!game.checkedAgainstRulebook && <p className="mt-4 text-[15px] text-mute">These numbers were not checked against the rulebook. When in doubt, trust the book.</p>}
    </section>
  )
}
