import { type ReactNode, useState } from 'react'
import { useConnections, useRemoveConnection } from '@/api/connection'
import type { Connection } from '@/api/contract'
import { Button, Dialog, Disclosure, ErrorNote, useToast } from '@/ui'
import { dayOf } from '@/ui/days'

export function Assistant() {
  const connections = useConnections()
  if (connections.isPending) return <p role="status" className="text-mute">Fetching your connections</p>
  const connected = connections.data ?? []
  const none = connections.isSuccess && connected.length === 0
  return (
    <>
      {connections.isError && <ErrorNote error={connections.error} title="Your connections didn't load" onRetry={() => void connections.refetch()} />}
      {none && <p className="flex min-h-[82px] items-center rounded-panel bg-panel px-4.5 text-mute">No assistant is connected yet.</p>}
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
          <li key={connection.id} className="flex items-center gap-4 rounded-panel bg-panel p-3.5 pl-4.5">
            <div className="min-w-0 flex-1 wrap-anywhere">
              <h3 className="text-lg font-bold">{connection.assistant}</h3>
              <p className="text-balance text-mute">
                Connected {dayOf(connection.since)}, last used {dayOf(connection.lastUsed)}
              </p>
            </div>
            <Button aria-label={`Remove ${connection.assistant}`} onClick={() => setRemoving(connection)}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {removing && <RemoveConnection connection={removing} onClose={() => setRemoving(null)} />}
    </>
  )
}

const address = () => `${window.location.origin}/mcp`

function Address() {
  const toast = useToast()
  const copy = () =>
    navigator.clipboard.writeText(address()).then(
      () => toast('Address copied'),
      () => toast('Copying is not allowed here. Select the address instead.'),
    )
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3">
      <p className="min-w-0 text-xl font-bold break-all select-all">{address()}</p>
      <Button onClick={() => void copy()}>Copy the address</Button>
    </div>
  )
}

function Steps() {
  const steps: ReactNode[] = [
    <>
      Copy this address.
      <Address />
    </>,
    <>
      Add it to your assistant.
      <dl className="mt-3 grid gap-3">
        <Way assistant="Claude">Open Customize, then Connectors. Choose "Add custom connector" and paste the address.</Way>
        <Way assistant="ChatGPT">Open Plugins, press the plus button and choose "Add custom MCP server". Paste the address under "Connection".</Way>
        <Way assistant="Claude Code">
          Run <code className="wrap-anywhere select-all">claude mcp add --transport http gemumasuta {address()}</code>, then sign in with <code>/mcp</code>.
        </Way>
      </dl>
    </>,
    'Allow it when Gemumasuta asks. Nothing it suggests is added until you keep it.',
  ]
  return (
    <ol className="grid gap-5 pt-1">
      {steps.map((step, index) => (
        <li key={index} className="grid grid-cols-[26px_minmax(0,1fr)] gap-3">
          <span aria-hidden="true" className="font-display text-heading leading-[25px]! text-mute">
            {index + 1}
          </span>
          <div className="text-pretty">{step}</div>
        </li>
      ))}
    </ol>
  )
}

function Way({ assistant, children }: { assistant: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-bold">{assistant}</dt>
      <dd>{children}</dd>
    </div>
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
