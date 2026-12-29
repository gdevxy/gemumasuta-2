import { createContext, type ReactNode, useContext, useState } from 'react'
import { useParams } from 'react-router'
import type { Game, Session, SessionCard, World } from '@/api/contract'
import { useGames } from '@/api/ruleset'
import { useSession, useSessions } from '@/api/script'
import { useWorld } from '@/api/world'
import { GamePage, StoryLanguage, WithSignature } from '@/ui'
import { Loading, Trouble } from './states'

export interface Story {
  world: World
  game: Game
  /** By number. */
  sessions: SessionCard[]
  /** The session in the address, or the one that was open before a screen of the whole story. */
  open: Pick<SessionCard, 'id' | 'number' | 'title'> | undefined
}

const StoryContext = createContext<Story | null>(null)
const SessionContext = createContext<Session | null>(null)

/** The campaign the current screen belongs to, already loaded and kept up to date. */
export function useStory(): Story {
  const story = useContext(StoryContext)
  if (!story) throw new Error('useStory needs a screen inside the shell')
  return story
}

/** The session named in the address, already loaded and kept up to date. */
export function useCurrentSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useCurrentSession needs a screen under /sessions/:sessionId')
  return session
}

/** The session named in the address, or null on the screens of the whole campaign. */
export const useMaybeSession = () => useContext(SessionContext)

export function StoryProvider({ children }: { children: ReactNode }) {
  const { sessionId, campaignId: campaignInAddress } = useParams()
  const session = useSession(sessionId)
  const campaignId = campaignInAddress ?? session.data?.campaignId
  const world = useWorld(campaignId)
  const sessions = useSessions(campaignId)
  const games = useGames()
  const [lastOpen, setLastOpen] = useState(sessionId)
  if (sessionId && sessionId !== lastOpen) setLastOpen(sessionId)

  const queries = [session, world, sessions, games].filter((query) => query.isEnabled)
  const failed = queries.find((query) => query.isError && query.data === undefined)
  if (failed) {
    return <Trouble error={failed.error} onRetry={() => queries.forEach((query) => query.isError && void query.refetch())} />
  }

  const game = games.data?.find(({ key }) => key === world.data?.campaign.game)
  if (!world.data || !sessions.data || !game || (sessionId && !session.data)) return <Loading />

  const open = session.data ?? sessions.data.find(({ id }) => id === lastOpen) ?? sessions.data.at(-1)
  return (
    <GamePage game={game.key}>
      <WithSignature>
        <StoryLanguage language={world.data.campaign.language}>
          <StoryContext value={{ world: world.data, game, sessions: sessions.data, open }}>
            <SessionContext value={session.data ?? null}>{children}</SessionContext>
          </StoryContext>
        </StoryLanguage>
      </WithSignature>
    </GamePage>
  )
}
