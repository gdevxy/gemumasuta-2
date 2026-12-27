import { useEffect, useEffectEvent } from 'react'
import { useCueDraft } from '@/api/assistant'
import type { Combatant, Evening, Id } from '@/api/contract'
import { useEvening } from '@/api/play'
import { answeredBefore, searchFor } from '@/features/play/evening'
import { useEveningActions } from '@/features/play/useEveningActions'
import { Words } from '@/features/play/Words'
import { Busy, Drawer, ErrorNote } from '@/ui'

interface Props { sessionId: Id; sceneId: Id; combatant: Combatant | undefined; onClose: () => void }

/** What somebody who is out carries, without leaving the fight. It is told in the scene as well. */
export const Search = ({ sessionId, sceneId, combatant, onClose }: Props) => {
  const evening = useEvening(sessionId).data
  return (
    <Drawer open={combatant !== undefined} onClose={onClose} title={combatant?.name ?? ''}>
      {combatant && evening && <Searching key={combatant.id} evening={evening} sceneId={sceneId} prompt={searchFor([combatant.name])} onClose={onClose} />}
    </Drawer>
  )
}

const Searching = ({ evening: known, sceneId, prompt, onClose }: { evening: Evening; sceneId: Id; prompt: string; onClose: () => void }) => {
  const actions = useEveningActions(known)
  const { draft, error, startedAt, ask, stop } = useCueDraft()
  const words = answeredBefore(actions.evening.cues, sceneId, prompt)
  const look = async () => {
    const answer = await ask({ sessionId: known.sessionId, sceneId, prompt })
    if (answer) await actions.store(sceneId, { ...answer, prompt })
  }
  const lookOnce = useEffectEvent(() => { if (!words) void look() })
  useEffect(() => lookOnce(), [])

  if (words) {
    return (
      <Words cue={words} kept={words.kept} onKeep={() => void actions.keep(words.id)} onTake={(finds) => void actions.takeFinds(words.id, finds)}
        onThrowAway={() => { onClose(); void actions.throwAway(words.id) }} />
    )
  }
  if (startedAt !== null) return <Busy what="Going through their things" startedAt={startedAt} onStop={() => { stop(); onClose() }} />
  if (error !== null) return <ErrorNote error={error} title="Nothing turned up this time" onRetry={() => void look()} className="bg-soft!" />
  return draft && <Words cue={{ ...draft, prompt }} busy onKeep={() => undefined} onThrowAway={onClose} />
}
