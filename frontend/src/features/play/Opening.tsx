import { useState } from 'react'
import type { Evening, Id, Scene, Session } from '@/api/contract'
import { Told } from '@/speech'
import { Button, classes, Dialog, SceneArt, SectionTitle, StoryText } from '@/ui'

const Passage = ({ title, text }: { title: string; text: string }) => text.trim() === '' ? null : (
  <section className="read-out mb-6 max-w-[920px] rounded-panel bg-panel p-5 sm:p-6">
    <SectionTitle icon="voice" className="mb-2 font-display text-title">{title}</SectionTitle>
    <Told text={text} />
  </section>
)

/** Where the evening stands, the way back into it, and the way to begin anew. */
const Standing = ({ scenes, evening, onScene, onStartAgain }: { scenes: Scene[]; evening: Evening; onScene: (sceneId: Id) => void; onStartAgain: () => void }) => {
  const current = scenes.find(({ id }) => id === evening.currentSceneId)
  const visited = scenes.filter(({ id }) => evening.visited.includes(id)).length
  return (
    <section aria-label="Where you stopped" className="mb-6 max-w-[920px] overflow-hidden rounded-panel bg-panel sm:flex">
      {current && (
        <div className="relative min-h-22 shrink-0 overflow-hidden sm:w-[30%] sm:max-w-64">
          <SceneArt size="medium" mood={current.mood} atmosphere={current.atmosphere} pictureId={current.pictureId} seed={current.id} />
        </div>
      )}
      <div className="grid min-w-0 flex-1 content-center gap-4 p-4 sm:p-6">
        <div>
          {current && <p className="text-mute">You stopped in</p>}
          {current && <p className="font-display text-title"><StoryText or="A place without a name">{current.name}</StoryText></p>}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span aria-hidden="true" className="flex flex-wrap gap-1">
              {scenes.map(({ id }) => <span key={id} className={classes('h-1.5 w-5 rounded-full', evening.visited.includes(id) ? 'bg-known' : 'bg-soft-strong')} />)}
            </span>
            {visited} of {scenes.length} places visited
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {current && <Button look="go" icon="play" className="max-sm:w-full" onClick={() => onScene(current.id)}>Go on playing</Button>}
          <Button icon="again" className="max-sm:w-full" onClick={onStartAgain}>Play again from the top</Button>
        </div>
      </div>
    </section>
  )
}

interface Props { session: Session; evening: Evening; onScene: (sceneId: Id) => void; onStartAgain: () => void }

/** What is read before the first scene. */
export const Opening = ({ session, evening, onScene, onStartAgain }: Props) => {
  const started = evening.visited.length > 0
  const [asking, setAsking] = useState(false)
  return (
    <section>
      <header className="play-title mb-6 pt-[clamp(8px,9vh,90px)]"><h1 className="font-display text-hero"><StoryText>{session.title}</StoryText></h1></header>
      {started && <Standing scenes={session.scenes} evening={evening} onScene={onScene} onStartAgain={() => setAsking(true)} />}
      <Passage title="Read this first" text={session.recap} />
      <Passage title={session.recap.trim() ? 'Then begin' : 'Read this first'} text={session.opening} />
      <SectionTitle icon="place" className="near-title">{started ? 'Go on in' : 'Where does it start?'}</SectionTitle>
      <ul className="grid gap-2 sm:grid-cols-2 min-[90rem]:grid-cols-3">
        {session.scenes.map((scene: Scene) => (
          <li key={scene.id}>
            <button type="button" onClick={() => onScene(scene.id)}
              className="group relative flex min-h-36 w-full items-end overflow-hidden rounded-panel text-left">
              <SceneArt size="medium" mood={scene.mood} atmosphere={scene.atmosphere} pictureId={scene.pictureId} seed={scene.id} />
              <span className="relative m-2.5 rounded-[min(var(--round-panel),14px)] bg-panel px-3.5 py-2 group-hover:bg-sheet">
                <b className="block font-display text-heading"><StoryText or="A place without a name">{scene.name}</StoryText></b><StoryText>{scene.place}</StoryText>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Play again from the top?"
        actions={<>
          <Button look="go" onClick={() => { setAsking(false); onStartAgain() }}>Start again</Button>
          <Button onClick={() => setAsking(false)}>Keep playing</Button>
        </>}>
        Everything that happened in this session is forgotten, and a running fight ends. The script and what you kept as true stay.
      </Dialog>
    </section>
  )
}
