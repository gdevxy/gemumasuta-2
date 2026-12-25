import { useSceneDraft } from '@/api/assistant'
import type { Id, SceneDraft } from '@/api/contract'
import { useStory } from '@/app/story'
import { Button, ErrorNote, SceneArt } from '@/ui'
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
          <ScenePreview scene={scene} />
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

function ScenePreview({ scene }: { scene: SceneDraft }) {
  const { world } = useStory()
  const names = (ids: Id[], items: { id: Id; name?: string; text?: string }[]) =>
    items.filter(({ id }) => ids.includes(id)).map(({ name, text }) => name ?? text)
  const people = names(scene.people, world.people)
  const secrets = names(scene.secrets, world.secrets)

  return (
    <>
      <div className="relative h-48 overflow-hidden rounded-panel">
        <SceneArt mood={scene.mood} seed={scene.name} />
      </div>
      <header>
        <h3 className="font-display text-title">{scene.name}</h3>
        <p className="text-mute">{scene.place}</p>
      </header>
      <div className="grid gap-4 text-read">
        {scene.readAloud.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      {scene.lookCloser.length > 0 && (
        <dl className="grid gap-3">
          {scene.lookCloser.map(({ what, text }) => (
            <div key={what}>
              <dt className="font-bold">{what}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      )}
      {scene.notes.length > 0 && (
        <section className="grid gap-3">
          <h4 className="font-display text-heading">Your notes</h4>
          {scene.notes.map(({ what, text }) => (
            <p key={what}>
              <b>{what}</b> {text}
            </p>
          ))}
        </section>
      )}
      {people.length > 0 && <p>With {people.join(', ')}.</p>}
      {secrets.length > 0 && <p>Can come out here: {secrets.join('. ')}.</p>}
      {scene.fight && <p className="font-bold text-warn">Comes with a fight: {scene.fight.name}</p>}
    </>
  )
}
