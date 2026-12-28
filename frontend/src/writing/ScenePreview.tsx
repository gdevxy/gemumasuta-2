import type { ReactNode } from 'react'
import type { Id, SceneDraft, Secret } from '@/api/contract'
import { Told } from '@/speech'
import { ALONE, classes, EditableText, type IconName, SceneArt, SectionTitle, StoryText } from '@/ui'
import { replaceAt } from '@/ui/lists'
import { FightPreview } from './FightPreview'
import { listed } from './words'

interface Props {
  scene: SceneDraft
  people: { id: Id; name: string }[]
  secrets: Secret[]
  /** Without it, everything is shown only. */
  onChange?: (scene: SceneDraft) => void
}

const Part = ({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) => (
  <section className="grid gap-3">
    <SectionTitle as="h4" icon={icon} className="font-display text-heading">{title}</SectionTitle>
    {children}
  </section>
)

/** A whole scene that nobody has kept yet. */
export function ScenePreview({ scene, onChange, ...known }: Props) {
  const { name, place, mood, atmosphere, readAloud } = scene
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 wrap-anywhere">
      <div className="relative h-48 overflow-hidden rounded-panel">
        <SceneArt size="medium" mood={mood} atmosphere={atmosphere} seed={name} />
      </div>
      <header>
        <h3 className={onChange ? 'sr-only' : 'font-display text-title'}><StoryText or="Untitled scene">{name}</StoryText></h3>
        {onChange && <EditableText singleLine label="Name of the scene" value={name} onChange={(next) => onChange({ ...scene, name: next })} className="font-display text-title" />}
        {onChange
          ? <EditableText singleLine label="Where it is" value={place} onChange={(next) => onChange({ ...scene, place: next })} className="text-mute" />
          : <p className="text-mute"><StoryText>{place}</StoryText></p>}
      </header>
      {readAloud.length > 0 && (
        <div className="grid gap-4">
          {readAloud.map((paragraph, index) => onChange
            ? <EditableText key={index} label={`Paragraph ${index + 1} of ${name || 'this scene'}`} value={paragraph} onChange={(next) => onChange({ ...scene, readAloud: replaceAt(readAloud, index, next) })} className="text-read" />
            : <Told key={index} text={paragraph} />)}
        </div>
      )}
      <SceneDetails scene={scene} onChange={onChange} {...known} />
    </div>
  )
}

/** Everything in a scene apart from its name, its place and what is read aloud first. */
export function SceneDetails({ scene, people, secrets, onChange }: Props) {
  const { name, lookCloser, notes, moments, fight } = scene
  const here = people.filter(({ id }) => scene.people.includes(id)).map(({ name }) => name || 'somebody')
  const revealed = secrets.filter(({ id }) => scene.secrets.includes(id))
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 wrap-anywhere">
      {here.length > 0 && <p className="text-lg">With {listed(here)}.</p>}
      {lookCloser.length > 0 && (
        <Part icon="look" title="If they look closer">
          <dl className="grid gap-3">
            {lookCloser.map((detail, index) => (
              <div key={index}>
                <dt className="font-bold"><StoryText>{detail.what}</StoryText></dt>
                <dd>
                  {onChange
                    ? <EditableText label={`What they find: ${detail.what}`} value={detail.text} onChange={(text) => onChange({ ...scene, lookCloser: replaceAt(lookCloser, index, { ...detail, text }) })} />
                    : <p className="whitespace-pre-line"><StoryText>{detail.text}</StoryText></p>}
                </dd>
              </div>
            ))}
          </dl>
        </Part>
      )}
      {notes.length > 0 && (
        <Part icon="unseen" title="Your notes">
          <dl className={classes('grid gap-3 rounded-panel px-4 py-3.5', ALONE)}>
            {notes.map(({ what, text }, index) => (
              <div key={index}>
                <dt className="font-bold"><StoryText>{what}</StoryText></dt>
                <dd className="whitespace-pre-line"><StoryText>{text}</StoryText></dd>
              </div>
            ))}
          </dl>
        </Part>
      )}
      {moments.length > 0 && (
        <Part icon="hourglass" title="To buy yourself time">
          {moments.map((moment, index) => onChange
            ? <EditableText key={index} label={`Moment ${index + 1} of ${name || 'this scene'}`} value={moment} onChange={(next) => onChange({ ...scene, moments: replaceAt(moments, index, next) })} />
            : <p key={index} className="whitespace-pre-line"><StoryText>{moment}</StoryText></p>)}
        </Part>
      )}
      {revealed.length > 0 && (
        <Part icon="lock" title="What can come out">
          <ul className="grid list-disc gap-1 pl-5">
            {revealed.map(({ id, text }) => <li key={id}><StoryText>{text}</StoryText></li>)}
          </ul>
        </Part>
      )}
      {fight && <FightPreview fight={fight} people={people} onChange={onChange && ((next) => onChange({ ...scene, fight: next }))} />}
    </div>
  )
}
