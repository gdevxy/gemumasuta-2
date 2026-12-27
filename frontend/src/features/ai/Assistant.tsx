import { useState } from 'react'
import { explain } from '@/api/client'
import { useConnections, useLetReadBooks, useRemoveConnection } from '@/api/connection'
import type { Connection } from '@/api/contract'
import { brandOfAssistant, Button, Dialog, Disclosure, ErrorNote, IconButton, Switch, useToast } from '@/ui'
import { dayOf } from '@/ui/days'
import { Steps } from './Steps'
import { Tile } from './Tile'

export function Assistant() {
  const connections = useConnections()
  if (connections.isPending) return <p role="status" className="text-mute">Fetching your connections</p>
  const connected = connections.data ?? []
  const none = connections.isSuccess && connected.length === 0
  return (
    <>
      {connections.isError && <ErrorNote error={connections.error} title="Your connections didn't load" onRetry={() => void connections.refetch()} />}
      {none && <p className="flex min-h-[76px] items-center gap-4 rounded-panel bg-panel p-3.5 text-mute"><Tile brand={undefined} connected={false} />No assistant is connected yet.</p>}
      {connected.length > 0 && <Connections connections={connected} />}
      <Disclosure title={connected.length > 0 ? 'Connect another assistant' : 'Connect an assistant'} defaultOpen={none}>
        <Steps />
      </Disclosure>
    </>
  )
}

function Connections({ connections }: { connections: Connection[] }) {
  const [removing, setRemoving] = useState<Connection | null>(null)
  return (
    <>
      <ul aria-label="Your connections" className="grid gap-2">
        {connections.map((connection) => (
          <li key={connection.id} className="grid gap-3 rounded-panel bg-panel p-3.5">
            <div className="flex items-center gap-3 sm:gap-4.5">
              <Tile brand={brandOfAssistant(connection)} connected />
              <div className="min-w-0 flex-1 wrap-anywhere">
                <h3 className="text-lg leading-snug font-bold">{connection.assistant}</h3>
                <p className="leading-snug text-balance text-mute">
                  Connected {dayOf(connection.since)}, last used {dayOf(connection.lastUsed)}
                </p>
              </div>
              <IconButton icon="remove" label={`Remove ${connection.assistant}`} className="max-sm:-mr-1.5" onClick={() => setRemoving(connection)} />
            </div>
            {connection.books !== undefined && <MayReadBooks connection={connection} books={connection.books} />}
          </li>
        ))}
      </ul>
      {removing && <RemoveConnection connection={removing} onClose={() => setRemoving(null)} />}
    </>
  )
}

function MayReadBooks({ connection, books }: { connection: Connection; books: boolean }) {
  const letRead = useLetReadBooks(connection.id)
  const toast = useToast()
  return (
    <Switch label={`${connection.assistant} may read my books`} checked={letRead.isPending ? letRead.variables : books} className="border-t border-line pt-3"
      onChange={(next) => letRead.mutate(next, { onError: (error) => toast(`Not saved. ${explain(error)}`) })} />
  )
}

function RemoveConnection({ connection, onClose }: { connection: Connection; onClose: () => void }) {
  const removeConnection = useRemoveConnection()
  const toast = useToast()
  const remove = () =>
    removeConnection.mutate(connection.id, {
      onSuccess: () => {
        onClose()
        toast(`${connection.assistant} is no longer connected`)
      },
    })
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Remove ${connection.assistant}?`}
      actions={
        <>
          <Button look="go" onClick={remove} disabled={removeConnection.isPending}>
            Remove it
          </Button>
          <Button onClick={onClose}>Keep it</Button>
        </>
      }
    >
      <p>It can't read your stories or suggest anything from now on. To use it again, connect it once more.</p>
      {removeConnection.isError && <ErrorNote error={removeConnection.error} className="mt-4 px-0!" />}
    </Dialog>
  )
}
