import { useEffect, useState, useSyncExternalStore } from 'react'
import { explain, hasStatus } from '@/api/client'
import { Button, Icon, useToast } from '@/ui'
import { type AnySaver, useSavers } from './Savers'

function useUnsaved() {
  const registry = useSavers()
  return useSyncExternalStore(registry.subscribe, registry.unsaved)
}

const JUST_SAVED_FOR = 4000

/** A quiet word about whether the last change is stored. Says nothing before the first change. */
export function SavingNote() {
  const unsaved = useUnsaved()
  const registry = useSavers()
  const [justSaved, setJustSaved] = useState(false)
  const pending = unsaved.length > 0

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const unsubscribe = registry.subscribe(() => {
      clearTimeout(timer)
      setJustSaved(true)
      timer = setTimeout(() => setJustSaved(false), JUST_SAVED_FOR)
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [registry])

  return (
    <span role="status" className="flex items-center gap-1.5 text-[15px] text-mute">
      {pending && <><span aria-hidden="true" className="m-1 size-2 animate-pulse rounded-full bg-current lg:hidden" /><span className="max-lg:sr-only">Saving</span></>}
      {!pending && justSaved && <><Icon name="check" size={17} /><span className="max-lg:sr-only">Saved</span></>}
    </span>
  )
}

/** Appears only when something could not be saved, and offers what to do about it. */
export function SavingTrouble() {
  const troubled = useUnsaved().filter((saver) => ['failed', 'conflict'].includes(saver.getState().status))
  if (troubled.length === 0) return null
  return (
    <div className="fixed right-[calc(var(--music-aside)+12px)] bottom-[calc(var(--music-bar)+12px)] left-3 z-30 mx-auto grid max-w-[760px] gap-2">
      {troubled.map((saver) =>
        saver.getState().status === 'conflict' ? (
          <Conflict key={saver.name} saver={saver} />
        ) : (
          <NotSaved key={saver.name} saver={saver} />
        ),
      )}
    </div>
  )
}

const NOTE = 'flex flex-wrap items-center gap-x-5 gap-y-3 rounded-panel bg-sheet p-4.5 shadow-[0_0_0_2px_var(--warn)]'

function Conflict({ saver }: { saver: AnySaver }) {
  const toast = useToast()
  const takeNewest = () => {
    const undo = saver.takeNewest()
    toast('You have the newest version', { undo })
  }
  return (
    <div role="alert" className={NOTE}>
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-bold">{saver.name} was changed somewhere else</p>
        <p>Your words are still here. Put them into the newest version, or take the newest version as it is.</p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Button look="go" onClick={saver.keepMine}>
          Keep my words
        </Button>
        <Button onClick={takeNewest}>Take the newest</Button>
      </div>
    </div>
  )
}

function NotSaved({ saver }: { saver: AnySaver }) {
  const { error } = saver.getState()
  return (
    <div role="alert" className={NOTE}>
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-bold">{saver.name} is not saved yet</p>
        <p>{explain(error)}</p>
      </div>
      {hasStatus(error, 404) ? (
        <Button onClick={saver.discard}>Let it go</Button>
      ) : (
        <Button onClick={() => void saver.flush()}>Try again</Button>
      )}
    </div>
  )
}
