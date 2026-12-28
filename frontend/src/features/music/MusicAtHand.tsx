import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router'
import type { Track } from '@/api/contract'
import { useSession } from '@/api/script'
import { GameFace } from '@/ui'
import { type MusicAtHand as AtHand, MusicContext, type Playing } from './atHand'
import { Dock } from './Dock'
import { canPlay } from './offers'

function useCampaignInAddress() {
  const { campaignId, sessionId } = useParams()
  const session = useSession(sessionId)
  return campaignId ?? session.data?.campaignId
}

/** Stands around a whole story, so that music isn't interrupted while one of its screens is loading. */
export function MusicAtHand({ children }: { children: ReactNode }) {
  const [playing, setPlaying] = useState<Playing | null>(null)
  const [others, setOthers] = useState<Track[]>([])
  const [undecided, setUndecided] = useState<string | null>(null)
  const place = useRef<string | null>(null)
  const opener = useRef<Element | null>(null)
  const campaignId = useCampaignInAddress()
  if (playing && campaignId && playing.campaignId !== campaignId) setPlaying(null)

  const decide = useCallback(() => setUndecided(null), [])
  const play = useCallback<AtHand['play']>((next, among) => {
    opener.current = document.activeElement
    setPlaying(next)
    setOthers(among.filter(canPlay))
    decide()
  }, [decide])
  const stop = useCallback(() => {
    setPlaying(null)
    decide()
    if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus({ preventScroll: true })
  }, [decide])
  const arrive = useCallback<AtHand['arrive']>((next, tracks) => {
    setOthers(tracks.filter(canPlay))
    if (place.current === next) return
    place.current = next
    setUndecided(next)
  }, [])
  const music = useMemo(() => ({ playing, play, stop, arrive, decide, undecided }), [playing, play, stop, arrive, decide, undecided])

  return (
    <MusicContext value={music}>
      <div className="with-music">{children}</div>
      <p role="status" className="sr-only">{playing && `Music: ${playing.track.title}`}</p>
      {playing && (
        <GameFace game={playing.game}>
          <Dock track={playing.track} others={others} onChange={(track) => setPlaying({ ...playing, track })} onStop={stop} />
        </GameFace>
      )}
    </MusicContext>
  )
}
