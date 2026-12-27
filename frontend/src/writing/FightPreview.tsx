import { type ReactNode, useId } from 'react'
import type { BattleMap, Fight, Id } from '@/api/contract'
import { pictureUrl } from '@/api/illustration'
import { BattleMapView, conditionOf, type MapToken, modelOf, type Spot } from '@/battleground'
import { Told } from '@/speech'
import { EditableText, SectionTitle, StoryText } from '@/ui'
import { replaceAt } from '@/ui/lists'

const standing = (id: string, name: string, { x, y }: Spot, player: boolean): MapToken =>
  ({ id, name, x, y, player, portraitId: null, condition: 'UNHURT', hidden: false })

const tokensOf = ({ foes, playerSpots }: Fight): MapToken[] => [
  ...playerSpots.map((spot, index) => standing(`spot-${index}`, `Player ${index + 1}`, spot, true)),
  ...foes.map((foe, index) => standing(`foe-${index}`, foe.name, foe, false)),
]

type Known = { id: Id; name: string }[]

/** Everybody once, with what they are called in this fight. */
const opponentsOf = ({ foes }: Fight, people: Known) =>
  [...new Set(foes.map(({ personId }) => personId))].map((id) => {
    const called = foes.filter(({ personId }) => personId === id).map(({ name }) => name).join(', ')
    const person = people.find((somebody) => somebody.id === id)
    return !person || person.name === called ? called : `${person.name || 'Somebody'}: ${called}`
  })

/** What the picture of a map can only hint at. */
const remarksOn = ({ rooms, pieces }: BattleMap) => [
  ...rooms.filter(({ name }) => name.trim()).map(({ name, unexplored, raised }) =>
    [name, unexplored && 'dark until a player walks in', raised && 'higher than the rest'].filter(Boolean).join(', ')),
  ...pieces.filter(({ note, state }) => note.trim() || state === 'ABSENT').map((piece) => {
    const thing = [modelOf(piece).name, conditionOf(piece)].filter(Boolean).join(', ')
    return piece.note.trim() ? `${thing}: ${piece.note}` : thing
  }),
]

const Entry = ({ title, children }: { title: ReactNode; children: ReactNode }) => (
  <div>
    <dt className="font-bold">{title}</dt>
    <dd>{children}</dd>
  </div>
)

const Listed = ({ title, items }: { title: string; items: string[] }) => items.length === 0 ? null : (
  <Entry title={title}>
    <ul className="grid gap-1">
      {items.map((item, index) => <li key={index} className="whitespace-pre-line">{item}</li>)}
    </ul>
  </Entry>
)

const NOTHING = 'Nothing to read yet'

interface PassageProps {
  title: string
  /** The title is written in the story too. */
  told?: boolean
  text: string
  onChange?: (text: string) => void
}

const Passage = ({ title, told = false, text, onChange }: PassageProps) => (
  <Entry title={told ? <StoryText>{title}</StoryText> : title}>
    {onChange
      ? <EditableText label={title} placeholder={NOTHING} value={text} onChange={onChange} className="text-lg" />
      : <Told text={text.trim() ? text : NOTHING} className="text-lg!" />}
  </Entry>
)

interface Props {
  fight: Fight
  people: Known
  /** Changes what is read aloud. Without it, everything is shown only. */
  onChange?: (fight: Fight) => void
}

/** The place, the opponents and every word of a fight. */
export function FightPreview({ fight, people, onChange }: Props) {
  const heading = useId()
  const { name, begin, plan, twist, endings, map } = fight
  const change = onChange && ((patch: Partial<Fight>) => onChange({ ...fight, ...patch }))
  const isShown = (text: string) => change !== undefined || text.trim() !== ''
  return (
    <section aria-labelledby={heading} className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <SectionTitle as="h4" id={heading} icon="swords" className="font-display text-heading text-warn">The fight{name && <>: <StoryText>{name}</StoryText></>}</SectionTitle>
      <BattleMapView map={map} label={`Map: ${name || 'the fight'}`} tokens={tokensOf(fight)} fit="build" picture={map.pictureId && pictureUrl(map.pictureId)} />
      <dl className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Listed title="Against" items={opponentsOf(fight, people)} />
        <Listed title="On the map" items={remarksOn(map)} />
        {isShown(begin) && <Passage title="Read to begin" text={begin} onChange={change && ((text) => change({ begin: text }))} />}
        {plan.trim() && <Passage title="How they fight" text={plan} />}
        {isShown(twist) && <Passage title="Something changes" text={twist} onChange={change && ((text) => change({ twist: text }))} />}
        {endings.map((ending, index) => (
          <Passage key={index} title={ending.when} told text={ending.text}
            onChange={change && ((text) => change({ endings: replaceAt(endings, index, { ...ending, text }) }))} />
        ))}
      </dl>
    </section>
  )
}
