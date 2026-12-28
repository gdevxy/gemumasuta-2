import type { Track } from '@/api/contract'
import { readLink } from './links'

export interface Moment { during: Track['during']; /** Of the scene they are in. */ scene: Track[]; story: Track[] }
export interface Offer { track: Track; reason: string }

export const canPlay = (track: Track) => Boolean(readLink(track.link)?.player)

/** What suits the moment comes first: the scene before the story, and what is meant for this before the rest. */
export function suiting({ during, scene, story }: Moment): Track[] {
  const now = (tracks: Track[]) => tracks.filter((track) => track.during === during)
  const later = (tracks: Track[]) => tracks.filter((track) => track.during !== during)
  return [...now(scene), ...now(story), ...later(scene), ...later(story)]
}

/** Music worth changing to, now that they are somewhere else. Nothing when what plays belongs here already. */
export function offerFor({ during, scene, story }: Moment, playing: Track | null): Offer | null {
  const fits = (tracks: Track[]) => tracks.filter((track) => track.during === during && canPlay(track))
  const [own] = fits(scene)
  const [any] = fits(story)
  if (playing && fits(scene).some(({ id }) => id === playing.id)) return null
  if (own) return { track: own, reason: during === 'FIGHT' ? 'This fight has its own music' : 'This place has its own music' }
  if (!any || playing?.during === during) return null
  if (during === 'FIGHT') return { track: any, reason: 'There is music for a fight' }
  return playing ? { track: any, reason: 'The fight is over' } : null
}
