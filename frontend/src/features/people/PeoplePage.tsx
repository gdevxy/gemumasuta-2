import { useState } from 'react'
import { useNavigate } from 'react-router'
import { usePersonDraft } from '@/api/assistant'
import type { Id, PersonDraft } from '@/api/contract'
import { useAddPerson } from '@/api/world'
import { useStory } from '@/app/story'
import { useRemoval } from '@/editing'
import { Truth } from '@/features/books/Truth'
import { Backdrop, Button, Drawer, ErrorNote, PictureCard, Portrait, StoryText } from '@/ui'
import { PersonPreview } from '@/writing/PersonPreview'
import { WriteForMe } from '@/writing/WritingHelp'
import { Players } from './Players'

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
      <Backdrop tone="quiet" />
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
              <p className="mt-0.5 leading-tight max-sm:text-[15px]"><StoryText>{person.role}</StoryText></p>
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
  const { game } = useStory()
  const addPerson = useAddPerson(campaignId)
  const drafting = usePersonDraft()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const add = (person: PersonDraft) =>
    addPerson.mutate(person, { onSuccess: ({ id }) => navigate(`/campaigns/${campaignId}/people/${id}`) })

  return (
    <div className="flex min-h-[240px] flex-col justify-end gap-2.5 rounded-panel bg-panel p-4">
      <h2 className="font-display text-title">{first ? 'Who is in it?' : 'Someone new'}</h2>
      <Button look={first ? 'go' : 'plain'} icon="pen" onClick={() => setOpen(true)}>
        Write me someone
      </Button>
      <Button icon="add" onClick={() => add(NOBODY)} disabled={addPerson.isPending}>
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
              <Truth kind="MADE_UP" className="-mb-3" />
              <PersonPreview person={person} game={game} />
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
