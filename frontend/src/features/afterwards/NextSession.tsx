import type { NewSession, SceneDraft } from '@/api/contract'
import { Button, Disclosure, EditableText, Icon } from '@/ui'

const Passage = ({ title, value, onChange }: { title: string; value: string; onChange: (value: string) => void }) => (
  <section className="rounded-panel bg-panel p-5 sm:p-6">
    <h3 className="mb-2 font-display text-title">{title}</h3>
    <EditableText className="text-read" label={title} value={value} onChange={onChange} />
  </section>
)

const SceneSketch = ({ scene, onChange, onRemove }: { scene: SceneDraft; onChange: (scene: SceneDraft) => void; onRemove: () => void }) => (
  <Disclosure title={<>{scene.name}<span className="block text-base font-normal text-mute">{scene.place}</span></>}>
    <EditableText singleLine className="font-display text-heading" label="Name of the scene" value={scene.name} onChange={(name) => onChange({ ...scene, name })} />
    <div className="mt-3 grid gap-3 text-lg">
      {scene.readAloud.map((text, index) => (
        <EditableText key={index} label={`Paragraph ${index + 1} of ${scene.name}`} value={text}
          onChange={(next) => onChange({ ...scene, readAloud: scene.readAloud.map((other, at) => (at === index ? next : other)) })} />
      ))}
    </div>
    <Button className="mt-4" icon="remove" onClick={onRemove}>Leave this scene out</Button>
  </Disclosure>
)

interface Props {
  draft: NewSession
  number: number
  saving: boolean
  onChange: (draft: NewSession) => void
  onKeep: () => void
  onThrowAway: () => void
}

/** The next session, to be read and changed before it exists. */
export const NextSession = ({ draft, number, saving, onChange, onKeep, onThrowAway }: Props) => {
  const replaceScene = (at: number, scenes: SceneDraft[]) =>
    onChange({ ...draft, scenes: [...draft.scenes.slice(0, at), ...scenes, ...draft.scenes.slice(at + 1)] })
  return (
    <section aria-label={`Session ${number}`} className="grid gap-3">
      <header className="play-title mb-3">
        <p className="text-lg">Session {number}. Nothing is kept yet.</p>
        <h2 className="font-display text-hero"><EditableText singleLine label="Title" value={draft.title} onChange={(title) => onChange({ ...draft, title })} /></h2>
      </header>
      <Passage title="Read this first" value={draft.recap} onChange={(recap) => onChange({ ...draft, recap })} />
      <Passage title="Then begin" value={draft.opening} onChange={(opening) => onChange({ ...draft, opening })} />
      {draft.timeline.length > 0 && (
        <section className="rounded-panel bg-panel p-5 sm:p-6">
          <h3 className="mb-2 font-display text-title">If nobody stops it</h3>
          <ol>{draft.timeline.map(({ at, what }, index) => <li key={index} className="flex gap-4 py-1.5"><b className="min-w-14 font-display text-[21px]">{at}</b>{what}</li>)}</ol>
        </section>
      )}
      <h3 className="near-title mt-5 mb-0!">Scenes</h3>
      {draft.scenes.map((scene, index) => (
        <SceneSketch key={index} scene={scene} onChange={(next) => replaceScene(index, [next])} onRemove={() => replaceScene(index, [])} />
      ))}
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button look="go" disabled={saving || draft.title.trim() === ''} onClick={onKeep}>Keep it and open the script<Icon name="forward" /></Button>
        <Button className="bg-panel!" disabled={saving} onClick={onThrowAway}>Throw it away</Button>
      </div>
    </section>
  )
}
