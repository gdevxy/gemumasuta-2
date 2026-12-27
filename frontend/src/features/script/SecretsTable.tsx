import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import type { Id, Scene, Secret } from '@/api/contract'
import { useAddSecret, useRemoveSecret } from '@/api/world'
import { useRemoval, useSecretEditor } from '@/editing'
import { Button, classes, EditableText, ErrorNote, Icon, IconButton, SectionTitle, StoryText, TextField } from '@/ui'
import { type Chances, chancesOf } from './chances'

export function SecretsTable({ campaignId, sessionId, secrets, scenes }: { campaignId: Id; sessionId: Id; secrets: Secret[]; scenes: Scene[] }) {
  return (
    <div>
      <SectionTitle icon="lock">Where each secret can come out</SectionTitle>
      {secrets.length === 0 ? (
        <p className="mt-2 text-mute">What is true, and nobody at the table knows yet? Write it down here, then choose the scenes that can give it away.</p>
      ) : (
        <table className="mt-3 w-full border-collapse rounded-panel bg-panel text-left">
          <thead className="sr-only">
            <tr>
              <th scope="col">Secret</th>
              <th scope="col">Scenes</th>
              <th scope="col">Remove</th>
            </tr>
          </thead>
          <tbody>
            {chancesOf(secrets, scenes).map((chances) => (
              <SecretRow key={chances.secret.id} campaignId={campaignId} sessionId={sessionId} {...chances} />
            ))}
          </tbody>
        </table>
      )}
      <AddSecret campaignId={campaignId} />
    </div>
  )
}

function SecretRow({ campaignId, sessionId, secret, scenes }: Chances & { campaignId: Id; sessionId: Id }) {
  const { value, change, flush } = useSecretEditor(campaignId, secret)
  const removeSecret = useRemoveSecret(campaignId)
  const { remove } = useRemoval()
  const risky = scenes.length < 2

  const removeThis = async () => {
    await flush()
    remove({ id: secret.id, message: 'Secret removed', commit: () => removeSecret.mutateAsync(secret.id) })
  }

  return (
    <tr className="border-b border-line align-top last:border-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_56px]">
      <td className="py-3.5 pl-4.5 max-sm:pb-1.5 sm:w-1/2">
        <EditableText label="Secret" value={value.text} onChange={(text) => change({ text })} />
      </td>
      <td className="py-3.5 pl-4 max-sm:col-span-2 max-sm:row-start-2 max-sm:px-4.5 max-sm:pt-0 sm:text-right">
        <ul className="flex flex-wrap gap-x-4 gap-y-0.5 sm:grid">
          {scenes.map(({ id, name }) => (
            <li key={id}>
              <Link to={`/sessions/${sessionId}/scenes/${id}`} className={classes('wrap-anywhere hover:underline', risky ? 'text-warn' : 'text-mute')}>
                <StoryText or="Untitled scene">{name}</StoryText>
              </Link>
            </li>
          ))}
        </ul>
        {risky && (
          <p className="flex items-center gap-1.5 sm:justify-end font-bold text-warn">
            <Icon name="alert" size={18} />{scenes.length === 0 ? 'No scene gives it away' : 'Only one chance'}
          </p>
        )}
      </td>
      <td className="w-14 py-1.5 pr-1.5 text-right max-sm:col-start-2 max-sm:row-start-1">
        <IconButton icon="remove" label={`Remove the secret: ${value.text}`} onClick={() => void removeThis()} />
      </td>
    </tr>
  )
}

function AddSecret({ campaignId }: { campaignId: Id }) {
  const [text, setText] = useState('')
  const addSecret = useAddSecret(campaignId)
  const add = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim()) addSecret.mutate(text.trim(), { onSuccess: () => setText('') })
  }
  return (
    <form onSubmit={add} className="mt-3 grid gap-3">
      <div className="flex gap-2">
        <TextField hideLabel label="A new secret" placeholder="Something only you know" value={text} onChange={setText} className="flex-1" />
        <Button type="submit" disabled={!text.trim() || addSecret.isPending}>
          Add
        </Button>
      </div>
      {addSecret.isError && <ErrorNote error={addSecret.error} />}
    </form>
  )
}
