import { useSceneDraft } from '@/api/assistant'
import type { Id, SceneDraft } from '@/api/contract'
import { useStory } from '@/app/story'
import { Button, ErrorNote } from '@/ui'
import { ScenePreview } from '@/writing/ScenePreview'
import { WriteForMe } from '@/writing/WritingHelp'

/** One sentence becomes a whole scene, which the GM reads before keeping it. */
export function WriteScene({
  sessionId,
  onKeep,
  keeping,
  error,
}: {
  sessionId: Id
  onKeep: (scene: SceneDraft) => void
  keeping: boolean
  error?: unknown
}) {
  const drafting = useSceneDraft()
  const { people, secrets } = useStory().world
  return (
    <WriteForMe
      label="Where does it happen, and what is going on?"
      placeholder="They follow the foreman home"
      action="Write it"
      working="Writing the scene"
      drafting={{ ...drafting, ask: (brief) => drafting.ask({ sessionId, brief }) }}
    >
      {(scene) => (
        <article className="grid gap-5">
          <ScenePreview scene={scene} people={people} secrets={secrets} />
          <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 bg-sheet py-4">
            <Button look="go" onClick={() => onKeep(scene)} disabled={keeping}>
              Keep this scene
            </Button>
            <Button onClick={drafting.clear}>Not this</Button>
          </div>
          {Boolean(error) && <ErrorNote error={error} title="The scene wasn't kept" />}
        </article>
      )}
    </WriteForMe>
  )
}
