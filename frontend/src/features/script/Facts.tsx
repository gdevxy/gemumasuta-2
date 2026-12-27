import { type FormEvent, useState } from 'react'
import type { Fact, Id } from '@/api/contract'
import { useAddFact, useRemoveFact } from '@/api/world'
import { useRemoval } from '@/editing'
import { Button, Disclosure, ErrorNote, Icon, IconButton, StoryText, TextField } from '@/ui'

export function Facts({ campaignId, facts }: { campaignId: Id; facts: Fact[] }) {
  const { remove, isRemoved } = useRemoval()
  const removeFact = useRemoveFact(campaignId)
  const addFact = useAddFact(campaignId)
  const [text, setText] = useState('')
  const visible = facts.filter(({ id }) => !isRemoved(id))

  const add = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim()) addFact.mutate({ text: text.trim(), origin: 'WRITTEN' }, { onSuccess: () => setText('') })
  }

  return (
    <Disclosure title={<span className="flex items-center gap-3"><span className="text-mute"><Icon name="world" /></span>Also true in this world ({visible.length})</span>}>
      <ul>
        {visible.map(({ id, text: fact }) => (
          <li key={id} className="flex items-start gap-3 border-b border-line py-1.5">
            <span className="min-w-0 flex-1 py-2"><StoryText>{fact}</StoryText></span>
            <IconButton
              icon="remove"
              label={`Remove: ${fact}`}
              onClick={() => remove({ id, message: 'No longer true', commit: () => removeFact.mutateAsync(id) })}
            />
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <TextField hideLabel label="Something else that is true" placeholder="Something else that is true" value={text} onChange={setText} className="flex-1" />
        <Button type="submit" disabled={!text.trim() || addFact.isPending}>
          Add
        </Button>
      </form>
      {addFact.isError && <ErrorNote error={addFact.error} className="mt-3 p-0!" />}
    </Disclosure>
  )
}
