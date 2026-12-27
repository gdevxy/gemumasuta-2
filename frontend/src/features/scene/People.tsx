import { useState } from 'react'
import { Link } from 'react-router'
import type { Id } from '@/api/contract'
import { useStory } from '@/app/story'
import { useRemoval } from '@/editing'
import { Button, CheckRow, Drawer, IconButton, Portrait, SectionTitle, StoryText } from '@/ui'

export function People({ chosen, voices, onChange }: { chosen: Id[]; voices: ReadonlyMap<string, string>; onChange: (people: Id[]) => void }) {
  const { world } = useStory()
  const { isRemoved } = useRemoval()
  const [choosing, setChoosing] = useState(false)
  const everyone = world.people.filter(({ id }) => !isRemoved(id))
  const here = everyone.filter(({ id }) => chosen.includes(id))
  const toggle = (id: Id, present: boolean) => onChange(present ? [...chosen, id] : chosen.filter((other) => other !== id))

  return (
    <div>
      <SectionTitle icon="people" className="mb-3 font-display text-title">Who's here</SectionTitle>
      <ul className="grid gap-1.5">
        {here.map((person) => (
          <li key={person.id} style={{ borderColor: voices.get(person.id) }} className="flex items-center overflow-hidden rounded-panel border-r-6 border-transparent bg-panel">
            <Link to={`/campaigns/${world.campaign.id}/people/${person.id}`} className="group flex min-w-0 flex-1 items-center gap-3.5">
              <Portrait person={person} className="h-[84px] w-[74px] shrink-0 rounded-none!" />
              <span className="min-w-0 py-2 leading-snug">
                <span className="block font-display text-[26px] wrap-anywhere group-hover:underline">{person.name}</span>
                {person.wants && <span className="line-clamp-2">Wants: <StoryText>{person.wants}</StoryText></span>}
              </span>
            </Link>
            <IconButton icon="close" label={`${person.name} isn't here`} onClick={() => toggle(person.id, false)} />
          </li>
        ))}
      </ul>
      {here.length === 0 && <p className="text-mute">Nobody yet.</p>}
      <Button icon="add" className="mt-3" onClick={() => setChoosing(true)}>
        {here.length === 0 ? 'Add someone' : 'Someone else'}
      </Button>
      <Drawer open={choosing} onClose={() => setChoosing(false)} title="Who's here?">
        {everyone.length === 0 ? (
          <p>
            Your story has no people yet. <Link to={`/campaigns/${world.campaign.id}/people`} className="font-bold underline">Add someone</Link>.
          </p>
        ) : (
          <ul className="grid gap-1.5">
            {everyone.map((person) => (
              <li key={person.id}>
                <CheckRow checked={chosen.includes(person.id)} onChange={(present) => toggle(person.id, present)}>
                  <span className="flex items-center gap-3.5">
                    <Portrait person={person} className="h-14 w-12 shrink-0" />
                    <span className="min-w-0">
                      <span className="block font-bold">{person.name}</span>
                      <span className="text-mute"><StoryText>{person.role}</StoryText></span>
                    </span>
                  </span>
                </CheckRow>
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </div>
  )
}
