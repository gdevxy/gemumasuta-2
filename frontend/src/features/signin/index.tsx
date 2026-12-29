import { type CSSProperties, useEffect, useId, useRef } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import type { GameKey, SignInProvider } from '@/api/contract'
import { SIGN_IN_NAMES, signInUrl, useLocalSignIn, useMe, useSignInOptions } from '@/api/identity'
import { useLandingHold } from '@/app/landing/leaving'
import { Loading } from '@/app/states'
import { rememberWayBack } from '@/app/wayBack'
import { faceOf } from '@/faces'
import { BrandMark, Button, classes, ErrorNote, FullMark, GameFace, Mark, SceneArt } from '@/ui'
import './signin.css'

const ABOUT = [{ to: '/privacy', name: 'Privacy' }, { to: '/terms', name: 'Terms' }]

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
      <div className="gutter mt-auto w-full pt-7 pb-[max(6vh,28px)] flat:py-3">
        <div data-wakes-mark className="flex w-fit items-center gap-3 roomy:block">
          <Mark place className="size-17 flat:size-13 roomy:hidden" />
          <div className="relative mb-5 -ml-1 hidden w-fit roomy:block">
            <span aria-hidden="true" className="absolute -inset-[45%] -z-1 bg-[radial-gradient(closest-side,rgb(6_15_14/.94)_35%,transparent)]" />
            <FullMark className="size-[clamp(104px,20vmin,208px)]" />
          </div>
          <h1 className="font-display text-[clamp(56px,10vw,140px)] flat:text-[52px]">Gemumasuta</h1>
        </div>
        <p className="mt-3 max-w-[560px] text-balance text-[clamp(20px,1.8vw,25px)] leading-snug flat:mt-1 flat:max-w-[360px] flat:text-[17px]">
          {connecting
            ? 'Sign in to connect your assistant.'
            : 'Write your story, know it by heart, and have an answer ready when your players do something else entirely.'}
        </p>
        <SignInChoices />
        <p className="mt-5 flex flex-wrap gap-x-6 flat:mt-0">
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

  if (options.isPending) return <Waiting />
  if (options.isError) {
    return <ErrorNote error={options.error} title="Signing in isn't possible right now" onRetry={() => void options.refetch()} className="mt-8 max-w-[560px]" />
  }

  const { providers, local: localAllowed } = options.data
  if (providers.length === 0 && !localAllowed) {
    return <p className="mt-8 max-w-[560px] bg-panel p-4.5">Nobody has set up a way to sign in on this server yet.</p>
  }
  return (
    <div className="mt-8 grid max-w-[560px] gap-3 flat:mt-3 flat:max-w-[344px] flat:gap-1">
      {search === '?failed' && <p role="alert" className="bg-panel p-4.5 font-semibold text-pretty text-warn flat:py-2.5">Signing in didn't work. Please try again.</p>}
      {wasSignedOutBeforeDeleting(state) && <p role="alert" className="bg-panel p-4.5 font-semibold text-pretty text-warn flat:py-2.5">You were signed out. Sign in again to see whether your account is still there.</p>}
      {providers.length > 0 && <Ways providers={providers} onLeave={() => from && rememberWayBack(from)} />}
      {localAllowed && (
        <Button look={providers.length === 0 ? 'go' : 'quiet'} className={classes('min-h-12 justify-self-start text-lg', providers.length === 0 ? 'px-6' : 'px-0!')} disabled={local.isPending} onClick={() => local.mutate()}>
          Go on without an account
        </Button>
      )}
      {local.isError && <ErrorNote error={local.error} onRetry={() => local.mutate()} />}
    </div>
  )
}

const ROW = 'mx-2 grid max-w-(--row) auto-cols-fr grid-flow-col gap-2.5 sm:gap-3'
const DOOR = 'h-27 sm:h-32 flat:h-22'
const rowOf = (doors: number) => ({ '--row': `${doors * 184}px` }) as CSSProperties

/** However many there are, none of them is more than the others. */
function Ways({ providers, onLeave }: { providers: SignInProvider[]; onLeave: () => void }) {
  const heading = useId()
  return (
    <section aria-labelledby={heading}>
      <h2 id={heading} className="font-display text-heading">Sign in with</h2>
      <ul className={classes('mt-3 flat:mt-2', ROW)} style={rowOf(providers.length)}>
        {providers.map((provider, at) => (
          <li key={provider}>
            <a href={signInUrl(provider)} onClick={onLeave} data-brand={provider} style={{ '--at': at } as CSSProperties} className={classes('way relative isolate grid place-content-center justify-items-center gap-2.5 flat:gap-1.5', DOOR)}>
              <span aria-hidden="true" className="way-glass absolute inset-0 -z-1">
                <span className="way-light" />
                <span className="way-tube" />
                <span className="way-spill" />
              </span>
              <BrandMark of={provider} className="way-mark size-10 sm:size-12 flat:size-8" />
              <span className="text-lg leading-none font-bold sm:text-xl flat:text-[17px]"><span className="sr-only">Sign in with </span>{SIGN_IN_NAMES[provider]}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Keeps the room for them, so that nothing jumps when they are there. */
function Waiting() {
  useLandingHold()
  return (
    <div role="status" className="mt-8 animate-[fade_.3s_.4s_both]">
      <p className="font-display text-heading text-mute">One moment</p>
      <div aria-hidden="true" className={classes('mt-3 flat:mt-2', ROW)} style={rowOf(3)}>
        {[0, 1, 2].map((door) => <span key={door} className={classes('way-waiting', DOOR)} />)}
      </div>
    </div>
  )
}

const GAMES: GameKey[] = ['draw-steel', 'paranoia-perfect', 'fifth-edition']

function Worlds() {
  return (
    <>
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-ground">
        <SceneArt mood="STREET" alive="scene" className="object-[30%_50%]" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(6_15_14/.95)_6%,rgb(6_15_14/.7)_45%,rgb(6_15_14/.1)_85%)]" />
      </div>
      <div aria-hidden="true" className="worlds -z-10">
        {GAMES.map((game) => (
          <GameFace key={game} game={game} className="world absolute inset-0 overflow-hidden">
            <SceneArt mood={faceOf(game).covers[0]} className="translate-x-(--centred)" />
          </GameFace>
        ))}
      </div>
    </>
  )
}
