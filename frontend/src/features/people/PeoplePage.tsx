import { useState } from 'react'
import { useNavigate } from 'react-router'
import { usePersonDraft } from '@/api/assistant'
import type { Campaign, Id, PersonDraft } from '@/api/contract'
import { useAddPerson } from '@/api/world'
import { useStory } from '@/app/story'
import { useCampaignEditor, useRemoval } from '@/editing'
import { Backdrop, Button, Drawer, EditableText, ErrorNote, IconButton, PictureCard, Portrait, useToast } from '@/ui'
import { removeAt, replaceAt } from '@/ui/lists'
import { WriteForMe } from '@/writing/WritingHelp'

const NOBODY: PersonDraft = {
  name: '',
  role: '',
  group: false,
  wants: '',
  fears: '',
  look: '',
  voice: '',
  hello: '',
  ask: [],
  push: [],
  never: '',
  sheet: {},
  skills: [],
  attacks: [],
  gear: '',
}

export function PeoplePage() {
  const { world, game } = useStory()
  const { isRemoved } = useRemoval()
  const people = world.people.filter(({ id }) => !isRemoved(id))
  const base = `/campaigns/${world.campaign.id}/people`

  return (
    <main className="gutter flex-1 pb-20">
      <Backdrop mood="STREET" tone="quiet" />
      <h1 className="pt-[clamp(20px,4vh,44px)] pb-6 font-display text-hero">Everyone</h1>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        {people.map((person) => (
          <li key={person.id} className="grid">
            <PictureCard
              to={`${base}/${person.id}`}
              art={<Portrait person={person} className="size-full rounded-none!" />}
              title={person.name || 'Somebody'}
              titleClass="text-[clamp(calc(var(--size-heading)*.8),2.1vw,31px)]"
              className="aspect-[3/4]"
            >
              <p className="mt-0.5 leading-tight max-sm:text-[15px]">{person.role}</p>
            </PictureCard>
          </li>
        ))}
        <li className="grid">
          <AddPerson campaignId={world.campaign.id} first={people.length === 0} />
        </li>
      </ul>
      <Players campaign={world.campaign} word={game.words.players} />
    </main>
  )
}

function AddPerson({ campaignId, first }: { campaignId: Id; first: boolean }) {
  const addPerson = useAddPerson(campaignId)
  const drafting = usePersonDraft()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const add = (person: PersonDraft) =>
    addPerson.mutate(person, { onSuccess: ({ id }) => navigate(`/campaigns/${campaignId}/people/${id}`) })

  return (
    <div className="flex min-h-[240px] flex-col justify-end gap-2.5 rounded-panel bg-panel p-4">
      <h2 className="font-display text-title">{first ? 'Who is in it?' : 'Someone new'}</h2>
      <Button look="go" onClick={() => setOpen(true)}>
        Write me someone
      </Button>
      <Button onClick={() => add(NOBODY)} disabled={addPerson.isPending}>
        By hand
      </Button>
      {addPerson.isError && !open && <ErrorNote error={addPerson.error} className="p-0!" />}
      <Drawer open={open} onClose={() => setOpen(false)} title="Write me someone">
        <WriteForMe
          label="Who are they?"
          placeholder="A courier who has read every letter she carries"
          action="Write them"
          working="Getting to know them"
          drafting={{ ...drafting, ask: (brief) => drafting.ask({ campaignId, brief }) }}
        >
          {(person) => (
            <article className="grid gap-5">
              <PersonPreview person={person} />
              <div className="flex flex-wrap gap-2.5">
                <Button look="go" onClick={() => add(person)} disabled={addPerson.isPending}>
                  Keep {person.name}
                </Button>
                <Button onClick={drafting.clear}>Not this one</Button>
              </div>
              {addPerson.isError && <ErrorNote error={addPerson.error} />}
            </article>
          )}
        </WriteForMe>
      </Drawer>
    </div>
  )
}

function PersonPreview({ person }: { person: PersonDraft }) {
  return (
    <>
      <header className="flex items-center gap-4">
        <Portrait person={person} className="h-28 w-[84px] shrink-0" />
        <div className="min-w-0">
          <h3 className="font-display text-title">{person.name}</h3>
          <p className="text-mute">{person.role}</p>
        </div>
      </header>
      <p className="font-display text-quote">"{person.hello}"</p>
      <p className="text-lg">{person.look}</p>
      <dl className="grid gap-3">
        {[
          ['Wants', person.wants],
          ['Fears', person.fears],
          ['Never says', person.never],
        ].map(([label, text]) => (
          <div key={label}>
            <dt className="text-mute">{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      {person.ask.length > 0 && <p className="text-mute">Has words ready about: {person.ask.map(({ topic }) => topic).join(', ')}.</p>}
    </>
  )
}

function Players({ campaign, word }: { campaign: Campaign; word: string }) {
  const { value, change } = useCampaignEditor(campaign)
  const toast = useToast()
  const { players } = value
  const remove = (index: number) => {
    change({ players: removeAt(players, index) })
    toast('Player removed', { undo: () => change({ players }) })
  }
  return (
    <section className="mt-14 max-w-[900px]">
      <h2 className="font-display text-title">Your players</h2>
      <p className="mt-1 mb-3 text-mute">The names of their {word}, as they appear on the map and in the turn order.</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {players.map((name, index) => (
          <li key={index} className="flex items-center gap-2 rounded-panel bg-panel py-1.5 pr-1.5 pl-5">
            <EditableText
              singleLine
              label={`Name of player ${index + 1}`}
              placeholder="Name"
              value={name}
              onChange={(text) => change({ players: replaceAt(players, index, text) })}
              className="min-w-0 flex-1 text-lg font-bold"
            />
            <IconButton icon="remove" label={`Remove ${name || `player ${index + 1}`}`} onClick={() => remove(index)} />
          </li>
        ))}
      </ul>
      <Button icon="add" className="mt-3" onClick={() => change({ players: [...players, ''] })}>
        Add a player
      </Button>
    </section>
  )
}
