import { useState, type ReactNode } from 'react'
import type { Detail, Evening, Id, Person, Scene } from '@/api/contract'
import { useSceneEditor } from '@/editing'
import { passagesOf, Told, voicesOf } from '@/speech'
import type { SceneTitleProps } from '@/faces'
import { ALONE, Button, classes, Disclosure, EditableText, Icon, Part, SectionTitle, StoryText } from '@/ui'
import { minutesToRead, readInScene } from './evening'
import { EditReadAloud, ReadAloud } from './ReadAloud'

const minutesText = (minutes: number) => (minutes === 0.5 ? 'half a minute' : `${minutes} min`)

/** `alone` is for the GM's eyes, and looks nothing like what is read out. */
const Details = ({ title, details, alone = false, editing, onChange }: {
  title: string; details: Detail[]; alone?: boolean; editing: boolean; onChange: (details: Detail[]) => void
}) => details.length === 0 ? null : (
  <section className="mt-9">
    <SectionTitle icon={alone ? 'unseen' : 'look'} className="near-title">
      {title}{alone && <small className="ml-2.5 inline-block font-(family-name:--font-text) text-[17px] font-semibold text-mute">for you alone</small>}
    </SectionTitle>
    <div className="grid gap-1.5">
      {details.map(({ what, text }, index) => editing
        ? <div key={index} className={classes('rounded-panel bg-panel px-4.5 py-4', alone && ALONE)}>
          <b className="text-lg"><StoryText>{what}</StoryText></b>
          <EditableText className={classes('mt-1', alone ? 'text-lg' : 'text-read')} label={`${title}: ${what}`} value={text}
            onChange={(next) => onChange(details.map((other, at) => (at === index ? { ...other, text: next } : other)))} />
        </div>
        : <Disclosure key={index} title={<StoryText>{what}</StoryText>} className={alone ? ALONE : undefined}>
          {alone ? <p className="text-lg whitespace-pre-line"><StoryText>{text}</StoryText></p> : <Told text={text} />}
        </Disclosure>)}
    </div>
  </section>
)

/** Where the GM is in the reading: a line for the corner of the eye, and the count. */
const Progress = ({ read, of }: { read: number; of: number }) => {
  const done = read >= of
  return (
    <>
      <span aria-hidden="true" className="absolute inset-x-0 -top-px h-[3px] bg-line">
        <span className={classes('block h-full transition-[width] duration-300', done ? 'bg-known' : 'bg-accent')} style={{ width: `${(read / of) * 100}%` }} />
      </span>
      <p className={classes('ml-auto flex items-center gap-1.5 text-[15px] font-semibold tabular-nums', done ? 'text-known' : 'text-mute max-sm:sr-only')}>
        {done ? <><Icon name="check" size={18} />All read</> : <>{read + 1} of {of}</>}
      </p>
    </>
  )
}

const UsualTitle = ({ name, place, reading }: SceneTitleProps) => (
  <>
    <h1 className="font-display text-hero"><StoryText or="A place without a name">{name}</StoryText></h1>
    <p className="mt-2 text-lg">{place && <><StoryText>{place}</StoryText>{reading && '. '}</>}{reading}</p>
  </>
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
  const written = scene.readAloud.some((text) => text.trim())
  const reading = !editing && written
  const canReadOn = reading && read < scene.readAloud.length
  const hasMoments = scene.moments.length > 0

  const toggleEditing = () => {
    if (editing) editor.change(({ readAloud }) => ({ readAloud: readAloud.filter((text) => text.trim() !== '') }))
    setEditing(!editing)
  }

  return (
    <section aria-label={scene.name || 'A place without a name'}>
      <header className="play-title mb-6 pt-(--title-from) [--title-from:clamp(4px,13dvh,150px)] max-md:in-data-room:[--title-from:4px] md:max-wide:[--title-from:4px]">
        <Part name="SceneTitle" usual={UsualTitle} with={{ name: scene.name, place: scene.place, reading: written ? `About ${minutesText(minutesToRead(scene.readAloud))} to read` : '' }} />
      </header>
      {people}
      <div>
        {editing
          ? <EditReadAloud paragraphs={scene.readAloud} passages={passages} voices={voices} here={here} onChange={(readAloud) => editor.change({ readAloud })} />
          : written
            ? <ReadAloud passages={passages} voices={voices} read={read} onRead={onRead} />
            : <p className={classes('rounded-t-panel bg-panel p-5 text-lg text-mute', !hasMoments && 'rounded-b-panel')}>Nothing to read here yet. Tell it in your own words, or write it now.</p>}
        {(reading || hasMoments) && (
          <div className={classes('z-10 flex flex-wrap items-center gap-2.5 rounded-b-panel border-t border-line bg-sheet px-4 py-3', canReadOn || hasMoments ? 'sticky bottom-(--music-bar)' : 'relative')}>
            {canReadOn && (
              <Button look="go" aria-keyshortcuts="Space" onClick={() => onRead(read + 1)}>
                Read, next
                <kbd aria-hidden="true" className="hidden rounded-[min(var(--round-panel),6px)] border border-current/50 px-1.5 text-[13px] leading-5 font-semibold lg:pointer-fine:inline">Space</kbd>
              </Button>
            )}
            {hasMoments && <Button icon="hourglass" onClick={onMoment}>Buy me time</Button>}
            {reading && <Progress read={read} of={scene.readAloud.length} />}
          </div>
        )}
      </div>
      <div className="mt-3 mb-6 flex flex-wrap gap-2.5">
        {fight}
        <Button icon={editing ? 'check' : 'pen'} className="bg-panel!" onClick={toggleEditing} aria-pressed={editing}>{editing ? 'Done editing' : written ? 'Edit the text' : 'Write the text'}</Button>
        {reading && read > 0 && <Button icon="again" className="bg-panel!" onClick={() => onRead(0)}>Read it again</Button>}
      </div>
      {children}
      <Details title="If they look closer" details={scene.lookCloser} editing={editing} onChange={(lookCloser) => editor.change({ lookCloser })} />
      <Details alone title="Your notes" details={scene.notes} editing={editing} onChange={(notes) => editor.change({ notes })} />
    </section>
  )
}
