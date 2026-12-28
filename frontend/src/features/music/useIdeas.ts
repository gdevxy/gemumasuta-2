import { useState } from 'react'
import { type MusicIdea, useMusicIdeas } from '@/api/assistant'
import type { Id } from '@/api/contract'

export interface OpenIdea extends MusicIdea { id: string }

/** Ideas wait here until each of them was kept or skipped, also while their window is closed. */
export function useIdeas(sessionId: Id, sceneId: Id | null) {
  const { error, startedAt, ask, stop } = useMusicIdeas()
  const [open, setOpen] = useState<OpenIdea[]>([])
  const [wish, setWish] = useState('')
  const find = async () => {
    const found = await ask({ sessionId, sceneId, wish: wish.trim() })
    if (found) setOpen(found.tracks.map((idea) => ({ ...idea, id: crypto.randomUUID() })))
  }
  const decide = (id: string) => setOpen((now) => now.filter((idea) => idea.id !== id))
  return { error, startedAt, stop, open, wish, setWish, find, decide }
}
