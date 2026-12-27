import { useState, type ReactNode } from 'react'
import type { Detail, Evening, Id, Person, Scene } from '@/api/contract'
import { useSceneEditor } from '@/editing'
import { passagesOf, Told, voicesOf } from '@/speech'
import { Button, Disclosure, EditableText, StoryText } from '@/ui'
import { minutesToRead, readInScene } from './evening'
import { EditReadAloud, ReadAloud } from './ReadAloud'

const minutesText = (minutes: number) => (minutes === 0.5 ? 'half a minute' : `${minutes} min`)

const Details = ({ title, details, editing, onChange }: {
  title: string; details: Detail[]; editing: boolean; onChange: (details: Detail[]) => void
}) => details.length === 0 ? null : (
  <section className="mt-9">
    <h2 className="near-title">{title}</h2>
    <div className="grid gap-1.5">
      {details.map(({ what, text }, index) => editing
        ? <div key={index} className="rounded-panel bg-panel px-4.5 py-4">
          <b className="text-lg"><StoryText>{what}</StoryText></b>
          <EditableText className="mt-1 text-read" label={`${title}: ${what}`} value={text}
            onChange={(next) => onChange(details.map((other, at) => (at === index ? { ...other, text: next } : other)))} />
        </div>
        : <Disclosure key={index} title={<StoryText>{what}</StoryText>}><Told text={text} /></Disclosure>)}
    </div>
  </section>
)

interface Props {
  sessionId: Id
  scene: Scene
  evening: Evening
  onRead: (upTo: number) => void
  onMoment: () => void
  here: Person[]
  everyone: Person[]
  people: ReactNode
  fight: ReactNode
  /** Words for the unexpected, right below what is being read. */
  children: ReactNode
}

export const SceneStage = ({ sessionId, scene: known, evening, onRead, onMoment, here, everyone, people, fight, children }: Props) => {
  const editor = useSceneEditor(sessionId, known)
  const [editing, setEditing] = useState(false)
  const scene = editor.value
  const read = readInScene(evening, scene)
  const passages = passagesOf(scene.readAloud, here, everyone)
  const voices = voicesOf(passages)
  const canReadOn = !editing && read < scene.readAloud.length

  const toggleEditing = () => {
    if (editing) editor.change(({ readAloud }) => ({ readAloud: readAloud.filter((text) => text.trim() !== '') }))
    setEditing(!editing)
  }

  return (
    <section aria-label={scene.name}>
      <header className="play-title mb-6 pt-[clamp(4px,13dvh,150px)]">
        <h1 className="font-display text-hero"><StoryText>{scene.name}</StoryText></h1>
        <p className="mt-2 text-lg">{scene.place && <><StoryText>{scene.place}</StoryText>. </>}About {minutesText(minutesToRead(scene.readAloud))} to read</p>
      </header>
      {people}
      <div>
        {editing
          ? <EditReadAloud paragraphs={scene.readAloud} passages={passages} voices={voices} here={here} onChange={(readAloud) => editor.change({ readAloud })} />
          : scene.readAloud.length > 0 && <ReadAloud passages={passages} voices={voices} read={read} onRead={onRead} />}
        {(canReadOn || scene.moments.length > 0) && (
          <div className="sticky bottom-0 z-10 flex flex-wrap gap-2.5 rounded-b-panel border-t border-line bg-sheet px-4 py-3">
            {canReadOn && <Button look="go" onClick={() => onRead(read + 1)}>Read, next</Button>}
            {scene.moments.length > 0 && <Button onClick={onMoment}>Buy me time</Button>}
          </div>
        )}
      </div>
      <div className="mt-3 mb-6 flex flex-wrap gap-2.5">
        {fight}
        <Button className="bg-panel!" onClick={toggleEditing} aria-pressed={editing}>{editing ? 'Done editing' : 'Edit the text'}</Button>
        {!editing && read > 0 && <Button className="bg-panel!" onClick={() => onRead(0)}>Read it again</Button>}
      </div>
      {children}
      <Details title="If they look closer" details={scene.lookCloser} editing={editing} onChange={(lookCloser) => editor.change({ lookCloser })} />
      <Details title="Your notes" details={scene.notes} editing={editing} onChange={(notes) => editor.change({ notes })} />
    </section>
  )
}
