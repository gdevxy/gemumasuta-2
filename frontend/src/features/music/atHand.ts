import { createContext, useContext } from 'react'
import type { GameKey, Id, Track } from '@/api/contract'
import { useStory } from '@/app/story'

export interface Playing { track: Track; game: GameKey; campaignId: Id }

export interface MusicAtHand {
  playing: Playing | null
  /** `others` are what can be changed to without looking for it. */
  play: (playing: Playing, others: Track[]) => void
  stop: () => void
  /** Tells where they are, so that a place offers its music only until something was decided there. */
  arrive: (place: string, tracks: Track[]) => void
  decide: () => void
  /** The place nothing was decided about yet. */
  undecided: string | null
}

export const MusicContext = createContext<MusicAtHand | null>(null)

/** The music of the story that is open. Whatever plays goes on from screen to screen. */
export function useMusicAtHand() {
  const { campaign } = useStory().world
  const music = useContext(MusicContext)
  if (!music) throw new Error('useMusicAtHand needs a screen inside the shell')
  return {
    ...music,
    playing: music.playing?.track ?? null,
    play: (track: Track, others: Track[]) => music.play({ track, game: campaign.game, campaignId: campaign.id }, others),
  }
}
