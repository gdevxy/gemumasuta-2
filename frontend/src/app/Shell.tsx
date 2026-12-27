import { Suspense } from 'react'
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { useMe } from '@/api/identity'
import { SavingNote, SavingTrouble } from '@/editing'
import { WaitingForStory } from '@/features/suggestion/WaitingForYou'
import { classes, StoryText } from '@/ui'
import { ProfileMenu } from './ProfileMenu'
import { Loading, Trouble } from './states'
import { StoryProvider, useMaybeSession, useStory } from './story'

/** Sends signed-out visitors to the sign-in screen and back again afterwards. */
export function SignedIn() {
  const me = useMe()
  const { pathname, search, hash } = useLocation()
  if (me.isError) return <Trouble error={me.error} onRetry={() => void me.refetch()} />
  if (me.isPending) return <Loading />
  if (!me.data) return <Navigate to="/sign-in" replace state={{ from: pathname + search + hash }} />
  return (
    <>
      <Outlet />
      <SavingTrouble />
      <ScrollRestoration />
    </>
  )
}

export function StoryShell() {
  return (
    <StoryProvider>
      <div className="relative isolate flex min-h-dvh flex-col">
        <StoryBar />
        <WaitingForStory />
        <div className="relative isolate flex flex-1 flex-col">
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </StoryProvider>
  )
}

/** Opens a story where the GM is most likely to go on. */
export function OpenStory() {
  const { world, sessions } = useStory()
  const latest = sessions.at(-1)
  return <Navigate to={latest ? `/sessions/${latest.id}` : `/campaigns/${world.campaign.id}/people`} replace />
}

function StoryBar() {
  const { world, sessions } = useStory()
  const session = useMaybeSession()
  const sessionId = session?.id ?? sessions.at(-1)?.id
  const people = `/campaigns/${world.campaign.id}/people`

  return (
    <header className="story-bar gutter sticky z-20 flex flex-wrap items-center gap-x-5 max-sm:-top-13 sm:top-0">
      <Link to="/" className="flex min-h-13 items-center font-display text-[25px] text-mute hover:text-ink sm:min-h-[66px]">
        Stories
      </Link>
      <Link
        to={sessionId ? `/sessions/${sessionId}` : people}
        className="flex min-h-13 min-w-0 flex-1 items-center font-display text-[25px] sm:min-h-[66px]"
      >
        <span className="one-line"><StoryText or="Untitled story">{world.campaign.title}</StoryText></span>
      </Link>
      <SavingNote />
      <ProfileMenu className="sm:order-last" />
      <nav aria-label="Story" className="flex max-sm:-mx-2.5 max-sm:w-screen max-sm:justify-between sm:gap-[clamp(4px,1vw,18px)]">
        {sessionId && <Tab to={`/sessions/${sessionId}`} label="Script" end />}
        {sessionId && <Tab to={`/sessions/${sessionId}/play`} label="Play" />}
        <Tab to={people} label="People" />
        {sessionId && <Tab to={`/sessions/${sessionId}/afterwards`} label="Afterwards" />}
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
          'story-tab relative flex min-h-13 items-center px-2.5 font-semibold sm:min-h-[66px]',
          isActive ? 'active text-ink' : 'text-mute hover:text-ink',
        )
      }
    >
      {label}
    </NavLink>
  )
}
