import { Suspense, useLayoutEffect, useSyncExternalStore } from 'react'
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import type { Id } from '@/api/contract'
import { useMe } from '@/api/identity'
import { SavingNote, SavingTrouble } from '@/editing'
import { BooksBeside } from '@/features/books/BooksBeside'
import { LookUpButton } from '@/features/books/LookUpButton'
import { KeepSending } from '@/features/books/sending/KeepSending'
import { MusicAtHand } from '@/features/music'
import { SignInPage } from '@/features/signin'
import { WaitingForStory } from '@/features/suggestion/WaitingForYou'
import { classes, StoryText } from '@/ui'
import { ProfileMenu } from './ProfileMenu'
import { ToStories } from './PageBar'
import { Loading, Trouble } from './states'
import { SessionMenu } from './SessionMenu'
import { StoryProvider, useStory } from './story'
import { makeRoomFor, watchRoom, whoHasRoom } from './thisBrowser'

/** Around pages that anybody may read, signed in or not. */
export const OpenToAll = () => (
  <>
    <Outlet />
    <ScrollRestoration />
  </>
)

/** False until nothing of somebody else is left in this browser. */
function useOwnRoom(id: Id | undefined) {
  const guest = useSyncExternalStore(watchRoom, whoHasRoom)
  useLayoutEffect(() => {
    if (id !== undefined) makeRoomFor(id)
  }, [id])
  return guest === id
}

/** Welcomes signed-out visitors at the front door. From anywhere else it sends them to the sign-in screen and back again afterwards. */
export function SignedIn() {
  const me = useMe()
  const { pathname, search, hash } = useLocation()
  const hasRoom = useOwnRoom(me.data ? me.data.id ?? '' : undefined)
  if (me.isError) return <Trouble error={me.error} onRetry={() => void me.refetch()} />
  if (me.isPending) return <Loading />
  if (!me.data && pathname === '/') return <SignInPage />
  if (!me.data) return <Navigate to="/sign-in" replace state={{ from: pathname + search + hash }} />
  if (!hasRoom) return <Loading />
  return (
    <>
      <Outlet />
      <SavingTrouble />
      <KeepSending />
      <ScrollRestoration />
    </>
  )
}

export function StoryShell() {
  return (
    <MusicAtHand>
      <StoryProvider>
        <div className="relative isolate flex min-h-dvh flex-col">
          <BooksBeside bar={<StoryBar />}>
            <WaitingForStory />
            <div className="relative isolate flex flex-1 flex-col">
              <Suspense fallback={<Loading />}>
                <Outlet />
              </Suspense>
            </div>
          </BooksBeside>
        </div>
      </StoryProvider>
    </MusicAtHand>
  )
}

/** Opens a story where the GM is most likely to go on. */
export function OpenStory() {
  const { world, sessions } = useStory()
  const latest = sessions.at(-1)
  return <Navigate to={latest ? `/sessions/${latest.id}` : `/campaigns/${world.campaign.id}/people`} replace />
}

function StoryBar() {
  const { world, sessions, open } = useStory()
  const sessionId = open?.id
  const people = `/campaigns/${world.campaign.id}/people`
  const atTheTable = /\/(play|fight\/[^/]+)$/.test(useLocation().pathname)

  return (
    <header className="story-bar gutter sticky z-20 flex flex-wrap items-center gap-x-3.5 max-sm:-top-13 sm:gap-x-5 sm:top-0">
      <ToStories calm={atTheTable} className="min-h-13 sm:min-h-[66px]" wordClass="max-lg:sr-only" />
      {open && sessions.length > 1 ? (
        <div className="flex min-w-0 flex-1"><SessionMenu story={world.campaign.title} open={open} sessions={sessions} /></div>
      ) : (
        <Link
          to={sessionId ? `/sessions/${sessionId}` : people}
          className="flex min-h-13 min-w-0 flex-1 items-center font-display text-[25px] sm:min-h-[66px]"
        >
          <span className="one-line"><StoryText or="Untitled story">{world.campaign.title}</StoryText></span>
        </Link>
      )}
      <SavingNote />
      <ProfileMenu className="sm:order-last" />
      <nav aria-label="Story" className="flex max-sm:-mx-2.5 max-sm:w-screen max-sm:justify-between sm:gap-[clamp(4px,1vw,18px)]">
        {sessionId && <Tab to={`/sessions/${sessionId}`} label="Script" end />}
        {sessionId && <Tab to={`/sessions/${sessionId}/play`} label="Play" />}
        <Tab to={people} label="People" />
        {sessionId && <Tab to={`/sessions/${sessionId}/afterwards`} label="Afterwards" />}
        <LookUpButton className="self-center max-sm:mr-1 lg:ml-1" />
      </nav>
    </header>
  )
}

function Tab({ to, label, end }: { to: string; label: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        classes(
          'story-tab relative flex min-h-13 min-w-11 items-center justify-center px-2.5 font-semibold max-sm:px-[clamp(3px,1.6vw,10px)] sm:min-h-[66px]',
          isActive ? 'active text-ink' : 'text-mute hover:text-ink',
        )
      }
    >
      {label}
    </NavLink>
  )
}
