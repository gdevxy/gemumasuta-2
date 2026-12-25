import { useState } from 'react'
import { useReply } from '@/api/assistant'
import type { Id, Line } from '@/api/contract'

export interface Replies {
  typedFor: (personId: Id) => string
  type: (personId: Id, text: string) => void
  /** Not kept yet, newest first. */
  linesOf: (personId: Id) => Line[]
  drop: (personId: Id, line: Line) => void
  thinking: { personId: Id; startedAt: number } | null
  failed: { personId: Id; error: unknown } | null
  ask: (personId: Id) => Promise<void>
  stop: () => void
}

/** Answers in character. They keep arriving while the GM closes the person and looks at something else. */
export const useReplies = (sessionId: Id, sceneId: Id | null): Replies => {
  const reply = useReply()
  const [asked, setAsked] = useState<Id | null>(null)
  const [typed, setTyped] = useState<Record<Id, string>>({})
  const [lines, setLines] = useState<Record<Id, Line[]>>({})

  const ask = async (personId: Id) => {
    const said = (typed[personId] ?? '').trim()
    if (!said || !sceneId) return
    setAsked(personId)
    const line = await reply.ask({ sessionId, sceneId, personId, said })
    if (!line) return
    setLines((all) => ({ ...all, [personId]: [line, ...(all[personId] ?? [])] }))
    setTyped((all) => (all[personId]?.trim() === said ? { ...all, [personId]: '' } : all))
  }

  return {
    typedFor: (personId) => typed[personId] ?? '',
    type: (personId, text) => setTyped((all) => ({ ...all, [personId]: text })),
    linesOf: (personId) => lines[personId] ?? [],
    drop: (personId, line) => setLines((all) => ({ ...all, [personId]: (all[personId] ?? []).filter((other) => other !== line) })),
    thinking: asked !== null && reply.startedAt !== null ? { personId: asked, startedAt: reply.startedAt } : null,
    failed: asked !== null && reply.error !== null ? { personId: asked, error: reply.error } : null,
    ask,
    stop: reply.stop,
  }
}
