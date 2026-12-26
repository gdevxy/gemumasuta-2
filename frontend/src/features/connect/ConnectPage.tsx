import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { useConnections, useRemoveConnection } from '@/api/connection'
import type { Connection } from '@/api/contract'
import { Backdrop, Button, Dialog, ErrorNote, useToast } from '@/ui'
import { dayOf } from '@/ui/days'

export function ConnectPage() {
  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <header className="gutter flex min-h-[66px] items-center">
        <Link to="/" className="flex min-h-13 items-center font-display text-[25px] text-mute hover:text-ink">
          Stories
        </Link>
      </header>
      <main className="gutter pb-20">
        <div className="max-w-[820px]">
          <h1 className="pt-[clamp(8px,3vh,32px)] font-display text-hero">Connect your assistant</h1>
          <p className="mt-4 text-read text-pretty text-mute">
            Claude, ChatGPT or Claude Code can read your stories and suggest new ones, with sessions, scenes and people. Nothing is added until you keep it here.
          </p>
          <Address />
          <Steps />
          <Connections />
        </div>
      </main>
    </div>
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
    <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-panel bg-panel p-5">
      <p className="min-w-0 flex-1 basis-64 text-xl font-bold break-all select-all">{address()}</p>
      <Button look="go" onClick={() => void copy()}>
        Copy the address
      </Button>
    </div>
  )
}

function Steps() {
  const steps: ReactNode[] = [
    'Copy the address above.',
    <>
      Add it to your assistant:
      <dl className="mt-3 grid gap-3">
        <Way assistant="Claude">Open Customize, then Connectors. Choose "Add custom connector" and paste the address.</Way>
        <Way assistant="ChatGPT">Open Plugins, press the plus button and choose "Add custom MCP server". Paste the address under "Connection".</Way>
        <Way assistant="Claude Code">
          Run <code className="break-all select-all">claude mcp add --transport http gemumasuta {address()}</code>, then sign in with <code>/mcp</code>.
        </Way>
      </dl>
    </>,
    'Gemumasuta then asks whether you allow it.',
  ]
  return (
    <ol className="mt-6 grid gap-3">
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

function Connections() {
  const connections = useConnections()
  const [removing, setRemoving] = useState<Connection | null>(null)
  return (
    <section className="mt-14">
      <h2 id="connections" className="mb-4 font-display text-title">
        Your connections
      </h2>
      {connections.isError && <ErrorNote error={connections.error} title="Your connections didn't load" onRetry={() => void connections.refetch()} />}
      {connections.isPending && <p role="status" className="text-mute">Fetching your connections</p>}
      {connections.data?.length === 0 && <p className="text-mute">Nothing is connected yet.</p>}
      {connections.data && connections.data.length > 0 && (
        <ul aria-labelledby="connections" className="grid gap-2">
          {connections.data.map((connection) => (
            <li key={connection.id} className="flex items-center gap-4 rounded-panel bg-panel py-3.5 pr-3.5 pl-5">
              <div className="min-w-0 flex-1 wrap-anywhere">
                <p className="text-lg font-bold">{connection.assistant}</p>
                <p className="text-mute">
                  Connected {dayOf(connection.since)}, last used {dayOf(connection.lastUsed)}
                </p>
              </div>
              <Button aria-label={`Remove ${connection.assistant}`} onClick={() => setRemoving(connection)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {removing && <RemoveConnection connection={removing} onClose={() => setRemoving(null)} />}
    </section>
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
