import { useState } from 'react'
import type { Id, Scene, Session } from '@/api/contract'
import { Told } from '@/speech'
import { Button, Dialog, SceneArt, SectionTitle, StoryText } from '@/ui'

const Passage = ({ title, text }: { title: string; text: string }) => text.trim() === '' ? null : (
  <section className="mb-6 max-w-[920px] rounded-panel bg-panel p-5 sm:p-6">
    <SectionTitle icon="voice" className="mb-2 font-display text-title">{title}</SectionTitle>
    <Told text={text} />
  </section>
)

interface Props { session: Session; started: boolean; onScene: (sceneId: Id) => void; onStartAgain: () => void }

/** What is read before the first scene. */
export const Opening = ({ session, started, onScene, onStartAgain }: Props) => {
  const [asking, setAsking] = useState(false)
  return (
    <section>
      <header className="play-title mb-6 pt-[clamp(8px,9vh,90px)]"><h1 className="font-display text-hero"><StoryText>{session.title}</StoryText></h1></header>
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
      {started && <Button className="mt-8" onClick={() => setAsking(true)}>Play again from the top</Button>}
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
