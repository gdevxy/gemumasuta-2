import type { CombatProfile, Game, Person, PersonDraft } from '@/api/contract'
import { useCombatProfile } from '@/api/ruleset'
import { classes, SectionTitle, StoryText } from '@/ui'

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

type Initiative = NonNullable<CombatProfile['initiative']>

export const initiativeText = ({ base, dice, sides }: Initiative) => {
  if (dice === 0) return `${base}`
  if (sides !== 6) return `${dice === 1 ? '' : dice}D${sides} ${base < 0 ? '-' : '+'} ${Math.abs(base)}`
  return `${base} + ${dice}D${sides}`
}

/** A track without levels is a number that runs down to nothing. */
export const trackText = ({ levels, outAt }: CombatProfile['tracks'][number]) => {
  if (levels.length === 0) return `${outAt}`
  const names = levels.filter(Boolean)
  return names.length > 0 ? names.join(', ') : `${levels.length} boxes`
}

export const factsOfProfile = ({ tracks, initiative, numbers }: CombatProfile) => [
  ...(initiative ? [{ label: 'Initiative', value: initiativeText(initiative) }] : []),
  ...numbers,
  ...tracks.map((track) => ({ label: track.label, value: trackText(track) })),
]

export const factsOfAttacks = (attacks: Person['attacks']) => attacks.map(({ name, effect }) => ({ label: name, value: effect }))

interface Levels { Title: 'h3' | 'h4'; Part: 'h4' | 'h5' }

const Section = ({ section, sheet, Part }: { section: Game['sheet'][number]; sheet: Person['sheet'] } & Pick<Levels, 'Part'>) => {
  const filled = section.fields.filter(({ key }) => sheet[key]?.trim())
  const numbers = filled.filter(({ kind }) => kind === 'NUMBER')
  const words = filled.filter(({ kind }) => kind !== 'NUMBER')
  if (filled.length === 0) return null
  return (
    <section className="mt-5">
      <Part className="mb-2 font-bold text-mute">{section.label}</Part>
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

/** `level` is where its titles stand among the headings around it. */
export const Sheet = ({ game, person, level = 3 }: { game: Game; person: PersonDraft; level?: 3 | 4 }) => {
  const { Title, Part }: Levels = level === 3 ? { Title: 'h3', Part: 'h4' } : { Title: 'h4', Part: 'h5' }
  const profile = useCombatProfile(game.key, person.sheet)
  return (
    <section>
      <SectionTitle as={Title} icon="swords" className={classes(level === 3 && 'mt-8', 'font-display text-heading')}>In a fight</SectionTitle>
      <Facts facts={[...(profile.data ? factsOfProfile(profile.data) : []), ...factsOfAttacks(person.attacks)]} />
      <SectionTitle as={Title} icon="dice" className="mt-8 font-display text-heading">Sheet</SectionTitle>
      {game.sheet.map((section) => <Section key={section.label} section={section} sheet={person.sheet} Part={Part} />)}
      {person.skills.length > 0 && (
        <section className="mt-5">
          <Part className="font-bold text-mute">Skills</Part>
          <Facts facts={person.skills.map(({ name, level }) => ({ label: name, value: level }))} />
        </section>
      )}
      {person.gear && (
        <section className="mt-5">
          <Part className="font-bold text-mute">Carries</Part>
          <p className="mt-2 whitespace-pre-line"><StoryText>{person.gear}</StoryText></p>
        </section>
      )}
      {!game.checkedAgainstRulebook && <p className="mt-4 text-[15px] text-mute">These numbers were not checked against the rulebook. When in doubt, trust the book.</p>}
    </section>
  )
}
