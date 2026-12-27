import type { CueDraft, Evening, Id } from '@/api/contract'
import { useEveningCommands } from '@/api/play'
import { atHour, enteringScene, keepingCue, keepingFind, learning, readingUpTo, withoutCue } from './evening'
import { useAtOnce } from './useAtOnce'

/** The evening as the GM sees it, and what they can do to it. */
export const useEveningActions = (known: Evening) => {
  const commands = useEveningCommands(known.id)
  const { state: evening, send } = useAtOnce(known)

  const store = (sceneId: Id, cue: CueDraft) => send(() => commands.addCue.mutateAsync({ sceneId, cue }))
  const keep = (cueId: Id) => send(() => commands.keepCue.mutateAsync(cueId), keepingCue(cueId))

  return {
    evening,
    enter: (sceneId: Id) => send(() => commands.enterScene.mutateAsync(sceneId), enteringScene(sceneId)),
    read: (sceneId: Id, upTo: number) => send(() => commands.read.mutateAsync({ sceneId, upTo }), readingUpTo(sceneId, upTo)),
    setHour: (hour: number) => send(() => commands.setHour.mutateAsync(hour), atHour(hour)),
    setLearned: (secretId: Id, learned: boolean) =>
      send(() => commands.setLearned.mutateAsync({ secretId, learned }), learning(secretId, learned)),
    note: (text: string) => send(() => commands.note.mutateAsync(text)),
    store,
    keep,
    /** One after the other on the server, and all at once on the screen. */
    takeFinds: (cueId: Id, findIds: Id[]) => Promise.all(findIds.map((findId) =>
      send(() => commands.keepFind.mutateAsync({ cueId, findId }), keepingFind(cueId, findId)))),
    throwAway: (cueId: Id) => send(() => commands.removeCue.mutateAsync(cueId), withoutCue(cueId)),
    storeAndKeep: async (sceneId: Id, cue: CueDraft) => {
      const stored = await store(sceneId, cue)
      const mine = stored?.cues.findLast(({ read, kept }) => read === cue.read && !kept)
      return mine ? keep(mine.id) : null
    },
  }
}

export type EveningActions = ReturnType<typeof useEveningActions>
