import type { Fight, Id } from '@/api/contract'
import { useStory } from '@/app/story'
import { Button, EditableText, EntryList, useToast } from '@/ui'
import { blankFight } from './map'
import { MapEditor } from './MapEditor'

const TEXTS = [
  { name: 'begin', title: 'As it starts', placeholder: 'The moment it turns violent, ready to read aloud' },
  { name: 'plan', title: 'How they fight', placeholder: 'What they want, who runs, and when they give up' },
  { name: 'twist', title: 'The twist', placeholder: 'What changes everything after a round or two' },
] as const

export function FightEditor({ fight, people, onChange, onPicture }: {
  fight: Fight | null
  people: Id[]
  onChange: (fight: Fight | null) => void
  onPicture: (picture: Id | null) => void
}) {
  const { world, game } = useStory()
  const toast = useToast()

  if (!fight) {
    return (
      <section className="mt-14">
        <h2 className="font-display text-title">If it comes to a fight</h2>
        <p className="mt-1 mb-4 text-mute">Prepare the ground, the people in it and what you will say. Leave it out where nobody would draw a weapon.</p>
        <Button icon="add" onClick={() => onChange(blankFight(world.campaign.players.length, game.battlefield.scenery.grounds[0]))}>
          Prepare a fight
        </Button>
      </section>
    )
  }

  const remove = () => {
    onChange(null)
    toast('Fight removed', { undo: () => onChange(fight) })
  }

  return (
    <section className="mt-14">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-display text-title">If it comes to a fight</h2>
          <EditableText singleLine label="Name of the fight" value={fight.name} onChange={(name) => onChange({ ...fight, name })} className="mt-1 text-xl" />
        </div>
        <Button icon="remove" onClick={remove}>
          Remove the fight
        </Button>
      </div>
      <MapEditor fight={fight} suggested={people} onChange={onChange} onPicture={onPicture} />
      <div className="mt-8 grid items-start gap-2.5 lg:grid-cols-3">
        {TEXTS.map(({ name, title, placeholder }) => (
          <div key={name} className="rounded-panel bg-panel p-5">
            <h3 className="mb-2 font-display text-heading">{title}</h3>
            <EditableText label={title} placeholder={placeholder} value={fight[name]} onChange={(text) => onChange({ ...fight, [name]: text })} className="text-lg" />
          </div>
        ))}
      </div>
      <h3 className="mt-8 mb-3 font-display text-title">How it can end</h3>
      <EntryList items={fight.endings} onChange={(endings) => onChange({ ...fight, endings })} blank={{ when: '', text: '' }} entryName="Ending" addLabel="Another ending">
        {(ending, edit) => (
          <>
            <EditableText singleLine label="When" placeholder="What happened" value={ending.when} onChange={(when) => edit({ ...ending, when })} className="font-display text-heading" />
            <EditableText label="What you read" value={ending.text} onChange={(text) => edit({ ...ending, text })} className="text-lg" />
          </>
        )}
      </EntryList>
    </section>
  )
}
