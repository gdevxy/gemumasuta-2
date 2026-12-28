import { type ReactNode, useEffect, useState } from 'react'
import { explain } from '@/api/client'
import type { ConnectedSignIn, SignInProvider } from '@/api/contract'
import { isKnownSignIn, SIGN_IN_NAMES, useConnectSignIn, useRemoveSignIn, type useSignInOptions, type useSignIns } from '@/api/identity'
import { Section } from '@/app/Section'
import { Button, Dialog, ErrorNote, IconButton, Tile, useToast } from '@/ui'
import { dayOf } from '@/ui/days'
import type { Outcome } from './outcome'

type SignIns = ReturnType<typeof useSignIns>
type Options = ReturnType<typeof useSignInOptions>

export function WaysToSignIn({ outcome: { connected, trouble }, signIns, options }: { outcome: Outcome; signIns: SignIns; options: Options }) {
  const toast = useToast()
  const arrived = signIns.data?.some(({ provider }) => provider === connected) ? connected : undefined
  useEffect(() => {
    if (arrived) toast(`${SIGN_IN_NAMES[arrived]} is connected`)
  }, [arrived, toast])
  return (
    <Section id="sign-ins" title="Ways to sign in" line="Use any of them to get to the same stories." opensHere={Boolean(arrived ?? trouble)}>
      {trouble && <p role="alert" className="rounded-panel bg-panel p-4.5 font-semibold text-pretty text-warn">{trouble}</p>}
      {signIns.data
        ? <Ways connected={signIns.data} options={options} />
        : <ErrorNote error={signIns.error} title="Your ways to sign in didn't load" onRetry={() => void signIns.refetch()} />}
    </Section>
  )
}

function Ways({ connected, options }: { connected: ConnectedSignIn[]; options: Options }) {
  const connect = useConnect()
  const [removing, setRemoving] = useState<SignInProvider | null>(null)
  const known = connected.filter(({ provider }) => isKnownSignIn(provider))
  const others = (options.data?.providers ?? []).filter((option) => !connected.some(({ provider }) => provider === option))
  return (
    <>
      {known.length + others.length > 0 && (
        <ul className="grid gap-2">
          {known.map(({ provider, name, email, since }) => (
            <Way key={provider} provider={provider} connected line={email || name || `Connected ${dayOf(since)}`}>
              {connected.length > 1 && <IconButton icon="remove" label={`Remove ${SIGN_IN_NAMES[provider]}`} className="max-sm:-mr-1.5" onClick={() => setRemoving(provider)} />}
            </Way>
          ))}
          {others.map((provider) => (
            <Way key={provider} provider={provider} connected={false} line="Not connected">
              <Button aria-label={`Connect ${SIGN_IN_NAMES[provider]}`} disabled={connect.leaving} onClick={() => connect.start(provider)}>Connect</Button>
            </Way>
          ))}
        </ul>
      )}
      {options.isError && <ErrorNote error={options.error} title="What else you can connect didn't load" onRetry={() => void options.refetch()} />}
      {options.data && known.length + others.length === 0 && <p className="rounded-panel bg-panel p-4.5 text-mute">Nobody has set up a way to sign in on this server yet.</p>}
      {removing && (
        <RemoveWay provider={removing} left={known.map(({ provider }) => provider).filter((provider) => provider !== removing)} onClose={() => setRemoving(null)} />
      )}
    </>
  )
}

const Way = ({ provider, connected, line, children }: { provider: SignInProvider; connected: boolean; line: string; children: ReactNode }) => (
  <li className="flex min-h-19 items-center gap-3 rounded-panel bg-panel p-3.5 sm:gap-4.5">
    <Tile brand={provider} connected={connected} inviting />
    <div className="min-w-0 flex-1 wrap-anywhere">
      <h3 className="text-lg leading-snug font-bold">{SIGN_IN_NAMES[provider]}</h3>
      <p className="leading-snug text-mute">{line}</p>
    </div>
    {children}
  </li>
)

/** The page can return from the browser's memory, and is then ready for another try. */
function useConnect() {
  const { mutate, reset, isPending, isSuccess } = useConnectSignIn()
  const toast = useToast()
  useEffect(() => {
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [reset])
  return {
    leaving: isPending || isSuccess,
    start: (provider: SignInProvider) => mutate(provider, { onError: (error) => toast(`Not connected. ${explain(error)}`) }),
  }
}

function RemoveWay({ provider, left, onClose }: { provider: SignInProvider; left: SignInProvider[]; onClose: () => void }) {
  const removeSignIn = useRemoveSignIn()
  const toast = useToast()
  const name = SIGN_IN_NAMES[provider]
  const remove = () =>
    removeSignIn.mutate(provider, {
      onSuccess: () => {
        onClose()
        toast(`${name} no longer leads to this account`)
      },
    })
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Remove ${name}?`}
      actions={
        <>
          <Button look="go" onClick={remove} disabled={removeSignIn.isPending}>Remove it</Button>
          <Button onClick={onClose}>Keep it</Button>
        </>
      }
    >
      <p>
        {left.length > 0 && `You get to your stories with ${left.map((other) => SIGN_IN_NAMES[other]).join(' or ')} from now on. `}
        Signing in with {name} would open a new, empty account.
      </p>
      {removeSignIn.isError && <ErrorNote error={removeSignIn.error} className="mt-4 bg-transparent! p-0!" />}
    </Dialog>
  )
}
