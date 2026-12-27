import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import type { Id, Mood, Scene } from '@/api/contract'
import { useRemoveScene } from '@/api/script'
import { useCurrentSession, useStory } from '@/app/story'
import { useMapAhead } from '@/battleground'
import { Pins } from '@/features/books/Pins'
import { useRemoval, useSceneEditor } from '@/editing'
import { passagesOf, voicesOf } from '@/speech'
import { Backdrop, Button, ButtonLink, classes, EditableText, EmptyState, EntryList, SceneArt, SectionTitle } from '@/ui'
import { MOODS } from '@/writing/words'
import { Contents } from './Contents'
import { FightEditor } from './FightEditor'
import { withCurrent } from './map'
import { People } from './People'
import { ReadAloud } from './ReadAloud'
import { Secrets } from './Secrets'

export function ScenePage() {
  const { sceneId } = useParams()
  const session = useCurrentSession()
  const { isRemoved } = useRemoval()
  useMapAhead()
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
  const { world } = useStory()
  const everyone = world.people.filter(({ id }) => !isRemoved(id))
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
    <main className="gutter flex-1 pb-20 wrap-anywhere">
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

      <Contents scene={scene} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-[3.2vw] gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(300px,370px)]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10">
          <Part id="read-aloud">
            <ReadAloud paragraphs={paragraphs} passages={passages} voices={voices} here={here} onChange={(readAloud) => change({ readAloud })} />
          </Part>
          <Part id="look-closer">
            <SectionTitle icon="look" className="mb-3 font-display text-title">If they look closer</SectionTitle>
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
          </Part>
          <Part id="notes">
            <SectionTitle icon="unseen">Your notes</SectionTitle>
            <p className="mt-1 mb-3 text-mute">Tests, tactics, what is really going on. For you alone, never read out.</p>
            <EntryList alone items={scene.notes} onChange={(notes) => change({ notes })} blank={{ what: '', text: '' }} entryName="Note" addLabel="Add a note">
              {(note, edit) => (
                <>
                  <EditableText singleLine label="What it is about" value={note.what} onChange={(what) => edit({ ...note, what })} className="font-display text-heading" />
                  <EditableText label="What to remember" value={note.text} onChange={(text) => edit({ ...note, text })} className="text-lg" />
                </>
              )}
            </EntryList>
          </Part>
          <Part id="moments">
            <SectionTitle icon="hourglass">To buy yourself time</SectionTitle>
            <p className="mt-1 mb-3 text-mute">Small events to read aloud when you need a minute to think. In play, “Buy me time” gives you the next one.</p>
            <EntryList items={scene.moments} onChange={(moments) => change({ moments })} blank="" entryName="Moment" addLabel="Add a moment">
              {(moment, edit) => <EditableText label="What happens" value={moment} onChange={edit} className="text-lg" />}
            </EntryList>
          </Part>
        </div>
        <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10">
          <Part id="people"><People chosen={scene.people} voices={voices} onChange={(people) => change({ people })} /></Part>
          <Part id="secrets"><Secrets sceneId={scene.id} chosen={scene.secrets} onChange={(secrets) => change({ secrets })} /></Part>
          <Pins campaignId={world.campaign.id} />
          <MoodChoice mood={scene.mood} seed={scene.id} onChange={(mood) => change({ mood })} />
        </aside>
      </div>

      <Part id="fight" className="mt-14">
        <FightEditor fight={scene.fight} people={scene.people} onChange={(fight) => change({ fight })} onPicture={lay} />
      </Part>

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

/** Can be jumped to, clear of the bar at the top. */
const Part = ({ id, className, children }: { id: string; className?: string; children: ReactNode }) => (
  <section id={id} tabIndex={-1} className={classes('min-w-0 scroll-mt-18 outline-none sm:scroll-mt-24', className)}>{children}</section>
)

function MoodChoice({ mood, seed, onChange }: { mood: Mood; seed: string; onChange: (mood: Mood) => void }) {
  const { moods } = useStory().game.battlefield.scenery
  return (
    <fieldset>
      <legend className="mb-3"><SectionTitle icon="picture">What it looks like</SectionTitle></legend>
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
