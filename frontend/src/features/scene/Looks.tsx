import { useRef } from 'react'
import { flushSync } from 'react-dom'
import type { Atmosphere, Id, Mood } from '@/api/contract'
import { useStory } from '@/app/story'
import { atmosphereOf, Button, chosen as chosenIn, classes, SceneArt, SectionTitle, useFace, variesIn } from '@/ui'
import { DAY_TIMES, MOODS, SEASONS, WEATHERS } from '@/writing/words'
import { withCurrent } from './map'
import { OwnPicture } from './OwnPicture'

const PARTS = {
  time: { title: 'Time of day', words: DAY_TIMES },
  season: { title: 'Season', words: SEASONS },
  weather: { title: 'Weather', words: WEATHERS },
}

interface Look<Value extends string> { value: Value; name: string; mood: Mood; atmosphere: Atmosphere | null }

interface Props {
  mood: Mood
  atmosphere: Atmosphere | null
  /** What the game master brought instead of one of our pictures. */
  pictureId: Id | null
  pictureRefused: boolean
  seed: string
  onMood: (mood: Mood) => void
  onAtmosphere: (atmosphere: Atmosphere | null) => void
  onPicture: (picture: Id | null) => void
  describe: () => Promise<string>
}

/** The place of a scene, and how it feels there. */
export function Looks({ mood, atmosphere, pictureId, pictureRefused, seed, onMood, onAtmosphere, onPicture, describe }: Props) {
  const { moods } = useStory().game.battlefield.scenery
  const { pictures, hours } = useFace()
  const section = useRef<HTMLDivElement>(null)
  const now = atmosphereOf(mood, atmosphere, seed, hours)
  const parts = pictures === 'photos' && !pictureId ? variesIn(mood) : []
  const goBack = () => {
    flushSync(() => onAtmosphere(null))
    section.current?.querySelector<HTMLInputElement>('input[name=time]:checked')?.focus()
  }
  return (
    <div ref={section} role="group" aria-label="What it looks like" className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div>
        <SectionTitle icon="picture" className="mb-3 font-display text-title">What it looks like</SectionTitle>
        <OwnPicture pictureId={pictureId} refused={pictureRefused} describe={describe} onPicture={onPicture} />
      </div>
      <Pictures
        group="mood" legend={<span className="font-semibold">{pictureId ? 'Or go back to one of ours' : 'Or one of ours'}</span>} className="grid-cols-3" tile="h-24 text-[14px]" seed={seed}
        looks={withCurrent(moods, mood).map((value) => ({ value, name: MOODS[value], mood: value, atmosphere }))} chosen={pictureId ? null : mood} onChoose={onMood}
      />
      {parts.map((part) => {
        const { title, words } = PARTS[part]
        return (
          <Pictures
            key={part} group={part} legend={<span className="font-semibold">{title}</span>} className="grid-cols-4" tile="h-18 text-[13px]" seed={seed}
            looks={Object.entries(words).map(([value, name]) => ({ value, name, mood, atmosphere: chosenIn(mood, atmosphere, { [part]: value }, seed, hours) }))}
            chosen={now[part]} onChoose={(value) => onAtmosphere(chosenIn(mood, atmosphere, { [part]: value }, seed, hours))}
          />
        )
      })}
      {atmosphere && parts.length > 0 && <Button look="quiet" icon="undo" className="justify-self-start" onClick={goBack}>Back to the usual look</Button>}
    </div>
  )
}

function Pictures<Value extends string>({ group, legend, looks, chosen, seed, onChoose, className, tile }: {
  group: string; legend: React.ReactNode; looks: Look<Value>[]; chosen: Value | null; seed: string; onChoose: (value: Value) => void; className: string; tile: string
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5">{legend}</legend>
      <div className={classes('grid gap-1.5', className)}>
        {looks.map(({ value, name, mood, atmosphere }) => (
          <label
            key={value}
            className={classes(
              'relative flex cursor-pointer flex-col overflow-hidden rounded-[min(var(--round-panel),12px)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)',
              value === chosen && 'shadow-[0_0_0_3px_var(--accent)]', tile,
            )}
          >
            <input type="radio" name={group} className="sr-only" checked={value === chosen} onChange={() => onChoose(value)} />
            <span className="relative w-full flex-1">
              <SceneArt size="small" mood={mood} atmosphere={atmosphere} seed={seed} />
            </span>
            <span className="w-full truncate bg-panel px-2 py-0.5 font-semibold">{name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
