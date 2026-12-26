import { useNavigate, useParams } from 'react-router'
import type { Id, Mood, Scene } from '@/api/contract'
import { useRemoveScene } from '@/api/script'
import { useCurrentSession, useStory } from '@/app/story'
import { useRemoval, useSceneEditor } from '@/editing'
import { passagesOf, voicesOf } from '@/speech'
import { Backdrop, Button, ButtonLink, classes, EditableText, EmptyState, EntryList, SceneArt } from '@/ui'
import { FightEditor } from './FightEditor'
import { withCurrent } from './map'
import { People } from './People'
import { ReadAloud } from './ReadAloud'
import { Secrets } from './Secrets'

export function ScenePage() {
  const { sceneId } = useParams()
  const session = useCurrentSession()
  const { isRemoved } = useRemoval()
  const index = session.scenes.findIndex(({ id }) => id === sceneId)
  const scene = session.scenes[index]

  if (!scene || isRemoved(scene.id)) {
    return (
      <main className="gutter py-20">
        <Backdrop tone="quiet" />
        <EmptyState title="This scene isn't here any more" action={<ButtonLink to={`/sessions/${session.id}`}>Back to the script</ButtonLink>} />
      </main>
    )
  }
  return <SceneEditor key={scene.id} sessionId={session.id} scene={scene} next={session.scenes[index + 1]} />
}

function SceneEditor({ sessionId, scene: stored, next }: { sessionId: Id; scene: Scene; next: Scene | undefined }) {
  const { value: scene, change, flush } = useSceneEditor(sessionId, stored)
  const removeScene = useRemoveScene(sessionId)
  const { remove, isRemoved } = useRemoval()
  const everyone = useStory().world.people.filter(({ id }) => !isRemoved(id))
  const here = everyone.filter(({ id }) => scene.people.includes(id))
  const paragraphs = scene.readAloud.length > 0 ? scene.readAloud : ['']
  const passages = passagesOf(paragraphs, here, everyone)
  const voices = voicesOf(passages)
  const navigate = useNavigate()

  /** A picture takes a while to arrive, so it goes under the map as it is by then. */
  const lay = (pictureId: Id | null) =>
    change((now) => ({ fight: now.fight && { ...now.fight, map: { ...now.fight.map, pictureId } } }))

  const removeThis = async () => {
    await flush()
    remove({ id: scene.id, message: `${scene.name || 'Scene'} removed`, commit: () => removeScene.mutateAsync(scene.id) })
    void navigate(`/sessions/${sessionId}`)
  }

  return (
    <main className="gutter flex-1 pb-20">
      <Backdrop mood={scene.mood} pictureId={scene.pictureId} seed={scene.id} />
      <header className="hero">
        <h1 className="sr-only">{scene.name || 'Untitled scene'}</h1>
        <EditableText
          singleLine
          label="Name of the scene"
          value={scene.name}
          onChange={(name) => change({ name })}
          className="font-display text-hero"
        />
        <EditableText
          singleLine
          label="Where it is"
          placeholder="Where is it?"
          value={scene.place}
          onChange={(place) => change({ place })}
          className="mt-1.5 text-xl"
        />
      </header>

      <div className="grid items-start gap-x-[3.2vw] gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(300px,370px)]">
        <div className="grid min-w-0 gap-10">
          <ReadAloud paragraphs={paragraphs} passages={passages} voices={voices} here={here} onChange={(readAloud) => change({ readAloud })} />
          <section>
            <h2 className="mb-3 font-display text-title">If they look closer</h2>
            <EntryList
              items={scene.lookCloser}
              onChange={(lookCloser) => change({ lookCloser })}
              blank={{ what: '', text: '' }}
              entryName="Detail"
              addLabel="Something to notice"
            >
              {(detail, edit) => (
                <>
                  <EditableText singleLine label="What they look at" value={detail.what} onChange={(what) => edit({ ...detail, what })} className="font-display text-heading" />
                  <EditableText label="What they find" value={detail.text} onChange={(text) => edit({ ...detail, text })} className="text-lg" />
                </>
              )}
            </EntryList>
          </section>
          <section>
            <h2 className="font-display text-title">Your notes</h2>
            <p className="mt-1 mb-3 text-mute">Tests, tactics, what is really going on. For you alone, never read out.</p>
            <EntryList items={scene.notes} onChange={(notes) => change({ notes })} blank={{ what: '', text: '' }} entryName="Note" addLabel="Another note">
              {(note, edit) => (
                <>
                  <EditableText singleLine label="What it is about" value={note.what} onChange={(what) => edit({ ...note, what })} className="font-display text-heading" />
                  <EditableText label="What to remember" value={note.text} onChange={(text) => edit({ ...note, text })} className="text-lg" />
                </>
              )}
            </EntryList>
          </section>
          <section>
            <h2 className="font-display text-title">To buy yourself time</h2>
            <p className="mt-1 mb-3 text-mute">Small events to read aloud when you need a minute to think. In play, “Buy me time” gives you the next one.</p>
            <EntryList items={scene.moments} onChange={(moments) => change({ moments })} blank="" entryName="Moment" addLabel="Another moment">
              {(moment, edit) => <EditableText label="What happens" value={moment} onChange={edit} className="text-lg" />}
            </EntryList>
          </section>
        </div>
        <aside className="grid gap-10">
          <People chosen={scene.people} voices={voices} onChange={(people) => change({ people })} />
          <Secrets sceneId={scene.id} chosen={scene.secrets} onChange={(secrets) => change({ secrets })} />
          <MoodChoice mood={scene.mood} seed={scene.id} onChange={(mood) => change({ mood })} />
        </aside>
      </div>

      <FightEditor fight={scene.fight} people={scene.people} onChange={(fight) => change({ fight })} onPicture={lay} />

      <footer className="mt-14 flex flex-wrap items-center gap-2.5">
        <ButtonLink to={`/sessions/${sessionId}`} look="go">
          Back to the script
        </ButtonLink>
        {next && <ButtonLink to={`/sessions/${sessionId}/scenes/${next.id}`}>Next: {next.name || 'untitled scene'}</ButtonLink>}
        <Button icon="remove" className="sm:ml-auto" onClick={() => void removeThis()}>
          Remove this scene
        </Button>
      </footer>
    </main>
  )
}

const MOODS: Record<Mood, string> = {
  STREET: 'Street', INTERIOR: 'Indoors', INDUSTRIAL: 'Industrial', CLINICAL: 'Clinical', OPEN_ROAD: 'Open road', SKYLINE: 'Skyline',
  TAVERN: 'Tavern', VILLAGE: 'Village', FOREST: 'Forest', MOUNTAINS: 'Mountains', DUNGEON: 'Underground', HALL: 'Great hall',
}

function MoodChoice({ mood, seed, onChange }: { mood: Mood; seed: string; onChange: (mood: Mood) => void }) {
  const { moods } = useStory().game.battlefield.scenery
  return (
    <fieldset>
      <legend className="mb-3 font-display text-title">What it looks like</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {withCurrent(moods, mood).map((option) => (
          <label
            key={option}
            className={classes(
              'relative flex h-20 cursor-pointer items-end overflow-hidden rounded-[min(var(--round-panel),12px)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)',
              option === mood && 'shadow-[0_0_0_3px_var(--accent)]',
            )}
          >
            <input type="radio" name="mood" className="sr-only" checked={option === mood} onChange={() => onChange(option)} />
            <SceneArt mood={option} seed={seed} />
            <span className="relative w-full bg-panel px-2 py-0.5 text-[14px] font-semibold">{MOODS[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
