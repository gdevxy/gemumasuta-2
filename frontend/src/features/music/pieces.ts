import type { Track } from '@/api/contract'
import { useToast } from '@/ui'
import { insertAt } from '@/ui/lists'

export const MOST = 20

const NONE: Track[] = []

interface HasMusic { music?: Track[] }
/** Whatever keeps music and saves itself: a scene or the whole story. */
export interface Keeper { value: HasMusic; change: (edit: (now: HasMusic) => { music: Track[] }) => void }

export type PieceDraft = Omit<Track, 'id'>

export interface Pieces {
  tracks: Track[]
  isFull: boolean
  add: (draft: PieceDraft) => Track
  edit: (id: Track['id'], changes: Partial<PieceDraft>) => void
  remove: (track: Track) => void
}

/** Every change starts from the music as it is by then, so nothing written meanwhile gets lost. */
export function usePieces({ value, change }: Keeper): Pieces {
  const toast = useToast()
  const tracks = value.music ?? NONE
  const rewrite = (next: (tracks: Track[]) => Track[]) => change(({ music }) => ({ music: next(music ?? []) }))
  return {
    tracks,
    isFull: tracks.length >= MOST,
    add: (draft) => {
      const track = { ...draft, id: crypto.randomUUID() }
      rewrite((now) => [...now, track].slice(0, MOST))
      return track
    },
    edit: (id, changes) => rewrite((now) => now.map((track) => (track.id === id ? { ...track, ...changes } : track))),
    remove: (track) => {
      const place = tracks.findIndex(({ id }) => id === track.id)
      rewrite((now) => now.filter(({ id }) => id !== track.id))
      toast(`${track.title} removed`, { undo: () => rewrite((now) => insertAt(now, place, track)) })
    },
  }
}
