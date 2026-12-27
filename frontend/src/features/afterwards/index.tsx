import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useAftermath, useAssistant, useNextSession } from '@/api/assistant'
import { explain } from '@/api/client'
import type { Evening, NewSession } from '@/api/contract'
import { useEvening, useEveningCommands } from '@/api/play'
import { useCreateSession } from '@/api/script'
import { useAddFact, useRemoveFact } from '@/api/world'
import { Loading, Trouble } from '@/app/states'
import { useCurrentSession, useStory } from '@/app/story'
import { Backdrop, Busy, Button, ButtonLink, EmptyState, ErrorNote, SectionTitle, StoryText, TextArea, useToast } from '@/ui'
import { useEveningActions } from '@/features/play/useEveningActions'
import { Words } from '@/features/play/Words'
import { KeyNeeded } from '@/writing/WritingHelp'
import { changed, textsOfTrue, toWorldMoves, type WorldMove } from './worldMoves'
import { Moves } from './Moves'
import { NextSession } from './NextSession'
import { useKeptInTab } from '@/ui/useKeptInTab'
import '@/features/play/play.css'

const WhatHappened = ({ log }: { log: string[] }) => (
  <section>
    <SectionTitle icon="scroll" className="near-title">What happened</SectionTitle>
    <ul className="rounded-panel bg-panel px-4.5 py-1.5">
      {log.length === 0 && <li className="py-2.5 text-mute">Nothing yet.</li>}
      {log.map((entry, index) => <li key={index} className="border-b border-line py-2.5 last:border-0"><StoryText>{entry}</StoryText></li>)}
    </ul>
  </section>
)

const useWorldMoves = (sessionId: string, campaignId: string) => {
  const [moves, setMoves] = useKeptInTab<WorldMove[]>(`moves-${sessionId}`, [])
  const addFact = useAddFact(campaignId)
  const removeFact = useRemoveFact(campaignId)
  const toast = useToast()

  const accept = async (move: WorldMove) => {
    setMoves(changed(move.key, { saving: true }))
    try {
      const fact = await addFact.mutateAsync({ text: move.text.trim(), origin: 'FOLLOWS' })
      setMoves(changed(move.key, { factId: fact.id, saving: false }))
    } catch (error) {
      setMoves(changed(move.key, { saving: false }))
      toast(`Not saved. ${explain(error)}`)
    }
  }
  const takeBack = async (move: WorldMove) => {
    if (!move.factId) return
    setMoves(changed(move.key, { factId: null, saving: true }))
    try {
      await removeFact.mutateAsync(move.factId)
      setMoves(changed(move.key, { saving: false }))
    } catch (error) {
      setMoves(changed(move.key, { factId: move.factId, saving: false }))
      toast(`Not saved. ${explain(error)}`)
    }
  }
  return {
    moves, accept, takeBack,
    add: (more: WorldMove[]) => setMoves((all) => [...all, ...more]),
    change: (move: WorldMove) => setMoves(changed(move.key, move)),
    drop: ({ key }: WorldMove) => setMoves((all) => all.filter((move) => move.key !== key)),
  }
}

const PlayedEvening = ({ evening: known }: { evening: Evening }) => {
  const { world, sessions } = useStory()
  const session = useCurrentSession()
  const navigate = useNavigate()
  const toast = useToast()
  const helpless = useAssistant().data?.available === false
  const { note } = useEveningCommands(known.id)
  const createSession = useCreateSession()
  const aftermath = useAftermath()
  const nextSession = useNextSession()
  const worldMoves = useWorldMoves(session.id, world.campaign.id)
  const [told, setTold] = useKeptInTab(`told-${session.id}`, '')
  const [draft, setDraft] = useKeptInTab<NewSession | null>(`next-${session.id}`, null)
  const [noted, setNoted] = useState(false)
  const { evening, keep: keepCue, takeFinds, throwAway } = useEveningActions(known)
  const homeless = evening.cues.filter(({ sceneId }) => sceneId === null)
  const accepted = textsOfTrue(worldMoves.moves)
  const nextNumber = Math.max(session.number, ...sessions.map(({ number }) => number)) + 1

  const noteDown = async (text: string) => {
    if (!text || noted) return true
    try {
      await note.mutateAsync(text)
      setNoted(true)
      return true
    } catch (error) {
      toast(`Not saved. ${explain(error)}`)
      return false
    }
  }
  const moveTheWorld = async () => {
    const text = told.trim()
    if (!(await noteDown(text))) return
    if (helpless) return setTold('')
    const answer = await aftermath.ask({ sessionId: session.id, told: text })
    if (!answer) return
    worldMoves.add(toWorldMoves(answer.moves))
    setTold('')
    setNoted(false)
  }
  const prepare = async () => {
    const next = await nextSession.ask({ sessionId: session.id, moves: accepted })
    if (!next) return
    setDraft(next)
    window.scrollTo({ top: 0 })
  }
  const keep = async (kept: NewSession) => {
    try {
      const created = await createSession.mutateAsync({ campaignId: world.campaign.id, session: kept })
      setDraft(null)
      toast(`Session ${created.number} is in the script`)
      await navigate(`/sessions/${created.id}`)
    } catch (error) {
      toast(`Not saved. ${explain(error)}`)
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void moveTheWorld()
  }

  if (draft) {
    return <NextSession draft={draft} world={world} number={nextNumber} saving={createSession.isPending} onChange={setDraft}
      onKeep={() => void keep(draft)} onThrowAway={() => setDraft(null)} />
  }
  return (
    <>
      <header className="play-title mb-7"><h1 className="font-display text-hero">What changed tonight?</h1></header>
      <div className="grid items-start gap-x-[4vw] gap-y-8 md:grid-cols-2">
        <WhatHappened log={evening.log} />
        <section>
          <SectionTitle icon="pen" className="near-title">Anything the app didn't see?</SectionTitle>
          <form onSubmit={submit} className="grid gap-3 rounded-panel bg-panel p-4.5">
            <TextArea label="What else happened" hideLabel value={told} onChange={(text) => { setTold(text); setNoted(false) }}
              placeholder="What they promised, whom they angered, what they took home." />
            <Button type="submit" look="go" className="justify-self-start" disabled={note.isPending || aftermath.startedAt !== null || (helpless && !told.trim())}>
              {helpless ? 'Write it down' : 'Move the world'}
            </Button>
          </form>
        </section>
      </div>
      {homeless.length > 0 && (
        <section className="mt-11">
          <SectionTitle icon="place" className="near-title">From scenes you removed</SectionTitle>
          <div className="grid items-start gap-2.5 md:grid-cols-2">
            {homeless.map((cue) => (
              <Words key={cue.id} cue={cue} kept={cue.kept} onKeep={() => void keepCue(cue.id)} onTake={(finds) => void takeFinds(cue.id, finds)} onThrowAway={() => void throwAway(cue.id)} />
            ))}
          </div>
        </section>
      )}
      <section className="mt-11">
        <SectionTitle icon="world" className="near-title">Meanwhile, the world moves</SectionTitle>
        <div className="grid gap-1.5">
          <p className="rounded-panel bg-panel px-4.5 py-3 text-pretty text-mute">
            {helpless ? <KeyNeeded /> : 'Nothing here is true until you say so.'}
          </p>
          {aftermath.startedAt !== null && <Busy what="Asking who would act on this" startedAt={aftermath.startedAt} onStop={aftermath.stop} />}
          {aftermath.startedAt === null && aftermath.error !== null && <ErrorNote error={aftermath.error} title="The world did not move" onRetry={() => void moveTheWorld()} />}
          <Moves moves={worldMoves.moves} people={world.people} onChange={worldMoves.change} onAccept={(move) => void worldMoves.accept(move)}
            onTakeBack={(move) => void worldMoves.takeBack(move)} onDrop={worldMoves.drop} />
        </div>
      </section>
      {!helpless && (
        <section className="mt-7 grid justify-items-start gap-3">
          <Button look="go" icon="calendar" disabled={accepted.length === 0 || nextSession.startedAt !== null} onClick={() => void prepare()}>Prepare session {nextNumber}</Button>
          {accepted.length === 0 && <p className="rounded-panel bg-panel px-4.5 py-2 text-mute">Make at least one move true first, so that the next session follows from it.</p>}
          {nextSession.startedAt !== null && <div className="w-full"><Busy what={`Writing session ${nextNumber}`} hint="A whole evening takes a minute or two." startedAt={nextSession.startedAt} onStop={nextSession.stop} /></div>}
          {nextSession.startedAt === null && nextSession.error !== null && <ErrorNote className="w-full" error={nextSession.error} title="The next session was not written" onRetry={() => void prepare()} />}
        </section>
      )}
    </>
  )
}

export const AfterwardsPage = () => {
  const session = useCurrentSession()
  const evening = useEvening(session.id)
  if (evening.isError && evening.data === undefined) return <Trouble error={evening.error} onRetry={() => void evening.refetch()} />
  if (evening.isPending) return <Loading />
  return (
    <>
      <Backdrop tone="quiet" seed={session.title} />
      <main className="gutter mx-auto w-full max-w-[1180px] flex-1 pt-9 pb-24">
        {evening.data
          ? <PlayedEvening key={evening.data.id} evening={evening.data} />
          : <EmptyState as="h1" title="This evening is still ahead" action={<ButtonLink look="go" to={`/sessions/${session.id}/play`}>To the table</ButtonLink>}>
            Scenes, fights and surprises collect here by themselves while you play.
          </EmptyState>}
      </main>
    </>
  )
}
