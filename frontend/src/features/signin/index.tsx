import { useEffect, useRef } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import type { GameKey } from '@/api/contract'
import { SIGN_IN_NAMES, signInUrl, useLocalSignIn, useMe, useSignInOptions } from '@/api/identity'
import { Loading } from '@/app/states'
import { rememberWayBack } from '@/app/wayBack'
import { BrandMark, Button, classes, ErrorNote, FullMark, GameFace, Mark, SceneArt, worldOf } from '@/ui'

const ABOUT = [{ to: '/privacy', name: 'Privacy' }, { to: '/terms', name: 'Terms' }, { to: '/credits', name: 'Credits' }]

const askedFor = (state: unknown) =>
  typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string' ? state.from : undefined

const wasSignedOutBeforeDeleting = (state: unknown) =>
  typeof state === 'object' && state !== null && 'signedOutBeforeDeleting' in state && state.signedOutBeforeDeleting === true

export function SignInPage() {
  const me = useMe()
  const { state, search } = useLocation()
  const connecting = search === '?connecting'
  if (me.data) return connecting ? <BackToTheQuestion /> : <Navigate to={askedFor(state) ?? '/'} replace />

  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <Worlds />
      <div className="gutter mt-auto w-full pt-7 pb-[max(6vh,28px)] lg:pt-40">
        <div data-wakes-mark className="flex w-fit items-center gap-3 roomy:block">
          <Mark place className="size-17 roomy:hidden" />
          <div className="relative mb-5 -ml-1 hidden w-fit roomy:block">
            <span aria-hidden="true" className="absolute -inset-[45%] -z-1 bg-[radial-gradient(closest-side,rgb(6_15_14/.94)_35%,transparent)]" />
            <FullMark className="size-[clamp(104px,20vmin,208px)]" />
          </div>
          <h1 className="font-display text-[clamp(56px,10vw,140px)]">Gemumasuta</h1>
        </div>
        <p className="mt-3 max-w-[560px] text-balance text-[clamp(20px,1.8vw,25px)] leading-snug">
          {connecting
            ? 'Sign in to connect your assistant.'
            : 'Write your story, know it by heart, and have an answer ready when your players do something else entirely.'}
        </p>
        <SignInChoices />
        <p className="mt-5 flex flex-wrap gap-x-6">
          {ABOUT.map(({ to, name }) => <Link key={to} to={to} className="inline-flex min-h-11 items-center underline underline-offset-4">{name}</Link>)}
        </p>
      </div>
    </main>
  )
}

/** A page load, because only the backend knows where the question was. */
function BackToTheQuestion() {
  const left = useRef(false)
  useEffect(() => {
    if (left.current) return
    left.current = true
    window.location.replace('/oauth2/continue')
  }, [])
  return <Loading />
}

function SignInChoices() {
  const { search, state } = useLocation()
  const from = askedFor(state)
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
      {search === '?failed' && <p role="alert" className="bg-panel p-4.5">Signing in didn't work. Please try again.</p>}
      {wasSignedOutBeforeDeleting(state) && <p role="alert" className="bg-panel p-4.5">You were signed out. Sign in again to see whether your account is still there.</p>}
      <div className="flex flex-wrap gap-2.5">
        {providers.map((provider, index) => (
          <a
            key={provider}
            href={signInUrl(provider)}
            onClick={() => from && rememberWayBack(from)}
            className={classes('inline-flex min-h-14 items-center gap-3 px-6 text-lg font-bold transition-colors max-sm:w-full', index === 0 ? 'bg-ink text-ground hover:bg-white' : 'bg-sheet text-ink inset-ring inset-ring-line hover:bg-panel')}
          >
            <BrandMark of={provider} className="size-6" />
            Sign in with {SIGN_IN_NAMES[provider]}
          </a>
        ))}
      </div>
      {localAllowed && (
        <Button look={providers.length === 0 ? 'go' : 'quiet'} className={classes('min-h-14 justify-self-start text-lg', providers.length === 0 ? 'px-6 max-sm:w-full' : 'px-0!')} disabled={local.isPending} onClick={() => local.mutate()}>
          Go on without an account
        </Button>
      )}
      {local.isError && <ErrorNote error={local.error} onRetry={() => local.mutate()} />}
    </div>
  )
}

const SLICES: { game: GameKey; clip: string }[] = [
  { game: 'draw-steel', clip: 'lg:[clip-path:polygon(58%_0,74%_0,60%_100%,44%_100%)] max-lg:[clip-path:polygon(0_0,44%_0,28%_100%,0_100%)]' },
  { game: 'paranoia-perfect', clip: 'lg:[clip-path:polygon(74%_0,90%_0,76%_100%,60%_100%)] max-lg:[clip-path:polygon(44%_0,78%_0,62%_100%,28%_100%)]' },
  { game: 'fifth-edition', clip: 'lg:[clip-path:polygon(90%_0,100%_0,100%_100%,76%_100%)] max-lg:[clip-path:polygon(78%_0,100%_0,100%_100%,62%_100%)]' },
]
const CENTRED: Partial<Record<GameKey, string>> = { 'draw-steel': 'lg:translate-x-[9%]', 'paranoia-perfect': 'lg:translate-x-[6%]', 'fifth-edition': 'lg:translate-x-[34%]' }

/** One slice of every game. On a narrow screen they stand above the words, in the room those leave. */
function Worlds() {
  return (
    <>
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-ground">
        <SceneArt mood="STREET" alive="scene" className="object-[30%_50%]" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(6_15_14/.95)_6%,rgb(6_15_14/.7)_45%,rgb(6_15_14/.1)_85%)]" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 -z-10 max-lg:relative max-lg:max-h-[38dvh] max-lg:min-h-40 max-lg:grow">
        {SLICES.map(({ game, clip }) => (
          <GameFace key={game} game={game} className={classes('absolute inset-0 overflow-hidden', clip)}>
            <SceneArt mood={worldOf(game).covers[0]} className={CENTRED[game]} />
          </GameFace>
        ))}
      </div>
    </>
  )
}
