import { Navigate, useLocation } from 'react-router'
import type { SignInOptions } from '@/api/contract'
import { signInUrl, useLocalSignIn, useMe, useSignInOptions } from '@/api/identity'
import { Loading } from '@/app/states'
import { Button, ErrorNote, GameFace, SceneArt } from '@/ui'

const PROVIDERS: Record<SignInOptions['providers'][number], string> = { google: 'Google', github: 'GitHub' }

const destination = (state: unknown) =>
  typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string' ? state.from : '/'

export function SignInPage() {
  const me = useMe()
  const { state } = useLocation()
  if (me.data) return <Navigate to={destination(state)} replace />

  return (
    <main className="relative isolate flex min-h-dvh items-end overflow-hidden">
      <TwoWorlds />
      <div className="gutter w-full pt-40 pb-[max(6vh,28px)]">
        <h1 className="font-display text-[clamp(60px,10vw,140px)]">Gemumasuta</h1>
        <p className="mt-3 max-w-[560px] text-[clamp(20px,1.8vw,25px)] leading-snug">
          Write your story, know it by heart, and have an answer ready when your players do something else entirely.
        </p>
        <SignInChoices />
      </div>
    </main>
  )
}

const refusal = (search: string) => {
  if (search === '?not-invited') return 'This account is not invited yet. Ask the owner of Gemumasuta to add your email address. With GitHub, your address has to be public on your profile.'
  if (search === '?failed') return "Signing in didn't work. Please try again."
  return null
}

function SignInChoices() {
  const { search } = useLocation()
  const trouble = refusal(search)
  const options = useSignInOptions()
  const local = useLocalSignIn()

  if (options.isPending) return <Loading />
  if (options.isError) {
    return <ErrorNote error={options.error} title="Signing in isn't possible right now" onRetry={() => void options.refetch()} className="mt-8 max-w-[560px]" />
  }

  const { providers, local: localAllowed } = options.data
  if (providers.length === 0 && !localAllowed) {
    return <p className="mt-8 max-w-[560px] bg-panel p-4.5">Nobody has set up a way to sign in on this server yet.</p>
  }
  return (
    <div className="mt-8 grid max-w-[560px] gap-3">
      {trouble && <p role="alert" className="bg-panel p-4.5">{trouble}</p>}
      <div className="flex flex-wrap gap-2.5">
        {providers.map((provider, index) => (
          <a
            key={provider}
            href={signInUrl(provider)}
            className={`inline-flex min-h-14 items-center px-7 text-lg font-bold transition-colors ${index === 0 ? 'bg-accent text-on-accent hover:bg-accent-strong' : 'bg-ink text-ground hover:bg-mute'}`}
          >
            Sign in with {PROVIDERS[provider]}
          </a>
        ))}
        {localAllowed && (
          <Button look={providers.length === 0 ? 'go' : 'plain'} className="min-h-14 bg-sheet! px-7 text-lg hover:bg-panel!" disabled={local.isPending} onClick={() => local.mutate()}>
            Go on without an account
          </Button>
        )}
      </div>
      {local.isError && <ErrorNote error={local.error} onRetry={() => local.mutate()} />}
    </div>
  )
}

function TwoWorlds() {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ground">
      <SceneArt mood="STREET" className="object-[30%_50%]" />
      <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(6_15_14/.95)_6%,rgb(6_15_14/.7)_45%,rgb(6_15_14/.1)_85%)]" />
      <GameFace game="paranoia-perfect" className="absolute inset-0 [clip-path:polygon(72%_0,100%_0,100%_100%,56%_100%)] max-lg:bottom-auto max-lg:h-[38%] max-lg:[clip-path:polygon(0_0,100%_0,100%_72%,0_100%)]">
        <SceneArt mood="SKYLINE" className="lg:translate-x-[6%]" />
      </GameFace>
    </div>
  )
}
