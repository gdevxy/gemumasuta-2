import { Fragment, memo, type ReactNode, useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { hasStatus } from '@/api/client'
import type { Change, ChangedThing, Game, Suggestion, World } from '@/api/contract'
import { useSessions } from '@/api/script'
import { useDiscardSuggestion, useKeepChanges } from '@/api/suggestion'
import { useRemoval } from '@/editing'
import { Button, classes, ErrorNote, Icon, KeepBar, Portrait, StoryText } from '@/ui'
import { dayOf } from '@/ui/days'
import { useKeptInTab } from '@/ui/useKeptInTab'
import { canKeep, changesIn, changesOf, type Choices, decided, entriesOf, groupsOf, isChosen, keepLabel, placeOf, UNDECIDED } from './changes'
import { compareWords, type Entry, type Piece, shortened, type Shown } from './compare'
import { addressOf } from './model'

const showEdited = () => document.querySelector('[data-edited]')?.scrollIntoView({ block: 'center' })

/** A review of a story: what goes and what comes, and which of it the GM wants. */
export function Review({ suggestion, world, game }: { suggestion: Suggestion; world: World; game: Game }) {
  const { id, from, at, changed, seen, incomplete } = suggestion
  const [choices, setChoices] = useKeptInTab<Choices>(`changes-${id}`, UNDECIDED)
  const keep = useKeepChanges(id)
  const discard = useDiscardSuggestion()
  const { remove } = useRemoval()
  const navigate = useNavigate()

  const all = changesOf(changed)
  const possible = all.filter(canKeep)
  const chosen = possible.filter((change) => isChosen(choices, change))
  const isDone = keep.isPending || keep.isSuccess
  const wasEdited = hasStatus(keep.error, 409)

  const keepThem = () => keep.mutateAsync({ changes: chosen.map((change) => change.id), seen }).then(
    (kept) => navigate(addressOf(kept), { replace: true }),
    (error: unknown) => hasStatus(error, 409) && setChoices(({ left }) => ({ left, taken: [] })),
  )
  const discardThem = () => {
    void navigate('/')
    remove({ id, message: 'Discarded', commit: () => discard.mutateAsync(id) })
  }

  return (
    <main className="flex flex-1 flex-col">
      <fieldset disabled={isDone} className="gutter min-w-0 flex-1 pt-8 pb-14">
        <legend className="sr-only">What {from} suggests</legend>
        <div className="grid max-w-[1000px] grid-cols-[minmax(0,1fr)] gap-10 wrap-anywhere">
          <header>
            <p className="text-lg">From {from}, {dayOf(at)}</p>
            <h1 className="mt-1 font-display text-hero">{changesIn(all.length)} to <StoryText or="your story">{world.campaign.title}</StoryText></h1>
            <p className="mt-3 text-lg text-mute">
              <Written kind="gone">Struck through</Written> goes, <Written kind="new">underlined</Written> is new. Nothing changes before you keep it.
            </p>
            {incomplete && <p className="mt-6 rounded-panel bg-panel px-5 py-4 font-semibold text-warn">Somebody or something in this was removed. It will be left out.</p>}
          </header>
          {groupsOf(changed).map((thing) => (
            <Thing key={`${thing.subject}-${thing.id}`} thing={thing} world={world}>
              {thing.changes.map((change, index) => (
                <OneChange key={change.id} change={change} from={from} world={world} game={game} name={nameOf(thing)}
                  isExplained={change.reason !== '' && change.reason !== thing.changes[index - 1]?.reason}
                  chosen={isChosen(choices, change)} onChoose={(next) => setChoices((now) => decided(now, change, next))} />
              ))}
            </Thing>
          ))}
        </div>
      </fieldset>
      <KeepBar>
        {wasEdited && !isDone && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <p role="alert" className="min-w-0 flex-1 basis-56 font-bold text-warn">The story was changed after you opened this, so nothing is kept yet. Have another look, then keep it.</p>
            {possible.some(({ state }) => state === 'CHANGED_SINCE') && <Button onClick={showEdited}>Show me</Button>}
          </div>
        )}
        {keep.isError && !wasEdited && <ErrorNote error={keep.error} title="Nothing is kept yet" className="p-0!" />}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button look="go" className="min-h-13 px-5 text-lg sm:px-7" onClick={() => void keepThem()} disabled={isDone || chosen.length === 0}>
            {isDone ? 'Keeping it' : keepLabel(chosen.length, possible.length)}
          </Button>
          <Button className="min-h-13 px-5 text-lg sm:px-7" onClick={discardThem} disabled={isDone}>{all.length === 1 ? 'Not this' : 'None of them'}</Button>
          <p className="ml-2.5 text-mute max-sm:hidden">You can change everything later, too.</p>
        </div>
      </KeepBar>
    </main>
  )
}

const nameOf = ({ subject, name }: ChangedThing) =>
  subject === 'STORY' ? 'the story' : subject === 'SECRET' ? 'what only you know' : name || 'something without a name'

const TITLES = { STORY: 'About the story', SECRET: 'What only you know', PERSON: 'Somebody', SESSION: 'Untitled session', SCENE: 'Untitled scene' }

function Thing({ thing, world, children }: { thing: ChangedThing; world: World; children: ReactNode }) {
  const { subject, id, name, sessionId } = thing
  const heading = useId()
  const sessions = useSessions(world.campaign.id).data ?? []
  const isNamed = subject !== 'STORY' && subject !== 'SECRET'
  const person = subject === 'PERSON' ? world.people.find((one) => one.id === id) : undefined
  const session = sessions.length > 1 ? sessions.find((one) => one.id === (subject === 'SCENE' ? sessionId : id)) : undefined
  const where = subject === 'SCENE' ? `Scene${session ? ` in session ${session.number}` : ''}` : subject === 'SESSION' ? `Session${session ? ` ${session.number}` : ''}` : ''
  return (
    <section aria-labelledby={heading}>
      <div className="mb-3 flex items-center gap-3.5">
        {person && <Portrait person={person} className="h-13 w-[42px] shrink-0" />}
        <div className="min-w-0">
          {where && <p className="text-mute">{where}</p>}
          <h2 id={heading} className="font-display text-title">{isNamed && name ? <StoryText>{name}</StoryText> : TITLES[subject]}</h2>
        </div>
      </div>
      <ul className="rounded-panel bg-panel">{children}</ul>
    </section>
  )
}

interface OneChangeProps {
  change: Change; from: string; world: World; game: Game; name: string
  isExplained: boolean; chosen: boolean; onChoose: (chosen: boolean) => void
}

function OneChange({ change, from, world, game, name, isExplained, chosen, onChoose }: OneChangeProps) {
  const { state, reason } = change
  const place = placeOf(change, game)
  const isLeftOut = state === 'FITS' && !chosen
  const button = chosen ? 'Leave out' : state === 'FITS' ? 'Put back' : 'Use it anyway'
  return (
    <li data-edited={state === 'CHANGED_SINCE' || undefined} className="border-b border-line px-5 py-4 last:border-0 sm:px-6">
      <div className="mb-1 flex min-h-[46px] items-center justify-between gap-x-4">
        <h3 className="min-w-0 flex-1 font-bold text-mute">{place}</h3>
        {canKeep(change) && (
          <Button className="shrink-0 max-sm:px-3.5" icon={chosen ? 'close' : state === 'FITS' ? 'undo' : 'check'} onClick={() => onChoose(!chosen)}>
            <span>{button}<span className="sr-only">: {place}, {name}</span></span>
          </Button>
        )}
      </div>
      {state === 'CHANGED_SINCE' && (
        <p className="mb-2 font-semibold text-warn">{chosen ? 'This replaces what you wrote' : 'You wrote something else here'} since {from} read it.</p>
      )}
      {state === 'ALREADY_SO' && <p className="text-lg text-mute">It already says so.</p>}
      {state === 'GONE' && <p className="text-lg text-mute">What this is about is not in your story any more.</p>}
      {isLeftOut && <p className="text-lg text-mute">Left out. This stays as it is.</p>}
      {canKeep(change) && !isLeftOut && (
        <>
          <Comparison change={change} world={world} />
          {isExplained && (
            <p className="mt-2.5 flex gap-2.5 text-mute">
              <span className="mt-0.5 shrink-0"><Icon name="companion" /></span>
              <span className="min-w-0"><span className="sr-only">Why: </span>{reason}</span>
            </p>
          )}
        </>
      )}
    </li>
  )
}

function compared(change: Change, world: World) {
  const entries = entriesOf(change, world)
  return entries.map((entry) => {
    if (entry.kind !== 'changed') return { entry, pieces: [], short: [], isCut: entry.kind === 'same' && entries.length > 1 }
    const pieces = cellsOf(entry)
    const short = pieces.map(shortened)
    return { entry, pieces, short, isCut: short.flat().some(({ kind }) => kind === 'cut') }
  })
}

/**
 * All words of it once the GM asks. Before that, only what is around the changes. Comparing long texts takes a moment, so
 * it happens once, and not again whenever the GM decides about something.
 */
const Comparison = memo(function Comparison({ change, world }: { change: Change; world: World }) {
  const [whole, setWhole] = useState(false)
  const shown = useMemo(() => compared(change, world), [change, world])
  const entries = shown.map(({ entry }) => entry)
  const staying = entries.filter(({ kind }) => kind === 'same').length
  const isReordered = staying === entries.length
  const isList = entries.length > 1
  return (
    <>
      <div className={classes('text-lg whitespace-pre-line', isList && 'grid gap-2.5')}>
        {isReordered && <p>The same, in another order.</p>}
        {shown.map(({ entry, pieces, short }, index) => {
          if (entry.kind === 'changed') return <Row key={index} cells={whole ? pieces : short} />
          if (entry.kind === 'same' && !whole) return null
          const kind = entry.kind
          return <Row key={index} cells={entry.row.map((text) => [{ kind, text }])} />
        })}
        {!whole && !isReordered && staying > 0 && <p className="text-base text-mute">{staying === 1 ? '1 other stays' : `${staying} others stay`} as before.</p>}
      </div>
      {(whole || shown.some(({ isCut }) => isCut)) && (
        <Button look="quiet" className="-ml-5 min-h-11! py-1! text-base font-semibold" aria-expanded={whole} onClick={() => setWhole(!whole)}>
          {whole ? 'Show only the changes' : 'Show all of it'}
        </Button>
      )}
    </>
  )
})

const cellsOf = ({ now, after }: Extract<Entry, { kind: 'changed' }>) =>
  Array.from({ length: Math.max(now.length, after.length) }, (_, index) => compareWords(now[index] ?? '', after[index] ?? ''))

const Row = ({ cells }: { cells: Shown[][] }) => {
  const written = cells.filter((pieces) => pieces.some((piece) => piece.kind === 'cut' || piece.text))
  return (
    <div>
      {written.map((pieces, index) => (
        <p key={index} className={classes(written.length > 1 && index === 0 && 'font-bold')}><Words pieces={pieces} /></p>
      ))}
    </div>
  )
}

/** Longer texts that have nothing in common are read one after the other. */
const LONG = 60

function Words({ pieces }: { pieces: Shown[] }) {
  const [gone, added] = pieces
  const isRewritten = pieces.length === 2 && gone?.kind === 'gone' && added?.kind === 'new' && gone.text.length + added.text.length > LONG
  return pieces.map((piece, index) => {
    if (piece.kind === 'cut') return <span key={index} className="text-mute">{index === 0 ? '... ' : index === pieces.length - 1 ? ' ...' : ' ... '}</span>
    if (piece.kind === 'same') return <StoryText key={index}>{piece.text}</StoryText>
    const follows = piece.kind === 'new' && pieces[index - 1]?.kind === 'gone'
    return (
      <Fragment key={index}>
        {follows && (isRewritten ? <br /> : ' ')}
        {/^\s*/.exec(piece.text)?.[0]}
        <Written kind={piece.kind}><StoryText>{piece.text.trim()}</StoryText></Written>
        {/\S(\s*)$/.exec(piece.text)?.[1]}
      </Fragment>
    )
  })
}

function Written({ kind, children }: { kind: Exclude<Piece['kind'], 'same'>; children: ReactNode }) {
  return kind === 'gone'
    ? <del className="text-mute line-through decoration-warn decoration-2"><span className="sr-only">removed: </span>{children}</del>
    : <ins className="rounded-[3px] bg-known/18 box-decoration-clone px-0.5 text-ink underline decoration-known decoration-2 underline-offset-4"><span className="sr-only">added: </span>{children}</ins>
}
