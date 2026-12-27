import type { NewSession, SceneDraft, World } from '@/api/contract'
import { Button, Disclosure, EditableText, Icon, SectionTitle, StoryText } from '@/ui'
import { FightReady, SceneFacts } from '@/writing/SceneFacts'
import { ScenePreview } from '@/writing/ScenePreview'

const Passage = ({ title, value, onChange }: { title: string; value: string; onChange: (value: string) => void }) => (
  <section className="rounded-panel bg-panel p-5 sm:p-6">
    <SectionTitle as="h3" icon="voice" className="mb-2 font-display text-title">{title}</SectionTitle>
    <EditableText className="text-read" label={title} value={value} onChange={onChange} />
  </section>
)

const SceneSketch = ({ scene, world, onChange, onRemove }: { scene: SceneDraft; world: World; onChange: (scene: SceneDraft) => void; onRemove: () => void }) => (
  <Disclosure title={(
    <>
      <StoryText>{scene.name}</StoryText>
      <span className="block text-base font-normal text-mute"><StoryText>{scene.place}</StoryText></span>
      <span className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5"><SceneFacts scene={scene} />{scene.fight && <FightReady />}</span>
    </>
  )}>
    <ScenePreview scene={scene} people={world.people} secrets={world.secrets} onChange={onChange} />
    <Button className="mt-6" icon="remove" onClick={onRemove}>Leave this scene out</Button>
  </Disclosure>
)

interface Props {
  draft: NewSession
  world: World
  number: number
  saving: boolean
  onChange: (draft: NewSession) => void
  onKeep: () => void
  onThrowAway: () => void
}

/** The next session, to be read and changed before it exists. */
export const NextSession = ({ draft, world, number, saving, onChange, onKeep, onThrowAway }: Props) => {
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
          <SectionTitle as="h3" icon="clock" className="mb-2 font-display text-title">If they do nothing</SectionTitle>
          <ol>{draft.timeline.map(({ at, what }, index) => <li key={index} className="flex gap-4 py-1.5"><b className="min-w-14 font-display text-[21px]">{at}</b><StoryText>{what}</StoryText></li>)}</ol>
        </section>
      )}
      <SectionTitle as="h3" icon="place" className="near-title mt-5 mb-0!">Scenes</SectionTitle>
      {draft.scenes.map((scene, index) => (
        <SceneSketch key={index} scene={scene} world={world} onChange={(next) => replaceScene(index, [next])} onRemove={() => replaceScene(index, [])} />
      ))}
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button look="go" disabled={saving || draft.title.trim() === ''} onClick={onKeep}>Keep it and open the script<Icon name="forward" /></Button>
        <Button className="bg-panel!" disabled={saving} onClick={onThrowAway}>Throw it away</Button>
      </div>
    </section>
  )
}
