import { useEffect, useRef, type ReactNode } from 'react'
import type { Evening, Hour, Id, Scene } from '@/api/contract'
import { classes, SceneArt, StoryText } from '@/ui'

const ITEM = 'flex w-full items-center gap-3 text-left leading-tight max-[74rem]:shrink-0'

interface EntryProps { current: boolean; onOpen: () => void; art: ReactNode; children: ReactNode }

const Entry = ({ current, onOpen, art, children }: EntryProps) => {
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const strip = button.current?.closest('[data-strip]')
    if (current && strip && button.current) strip.scrollLeft = button.current.offsetLeft - 60
  }, [current])
  return (
    <button ref={button} type="button" onClick={onOpen} aria-current={current ? 'true' : undefined}
      className={classes(ITEM, 'min-h-14 max-[74rem]:w-58 rounded-[min(var(--round-panel),14px)] p-1.5 pr-3 font-semibold',
        current ? 'bg-ink text-ground' : 'bg-panel text-ink hover:bg-sheet')}>
      <span className="relative block h-11 w-13 shrink-0 overflow-hidden rounded-[min(var(--round-panel),10px)] bg-soft">{art}</span>
      <span className="min-w-0 break-words">{children}</span>
    </button>
  )
}

const SceneEntry = ({ scene, current, visited, onOpen }: { scene: Scene; current: boolean; visited: boolean; onOpen: () => void }) => (
  <Entry current={current} onOpen={onOpen} art={<SceneArt mood={scene.mood} pictureId={scene.pictureId} seed={scene.id} />}>
    <span className={visited && !current ? 'line-through decoration-known decoration-2' : undefined}><StoryText or="A place without a name">{scene.name}</StoryText></span>
    {visited && !current && <span className="sr-only">, visited</span>}
  </Entry>
)

const HourEntry = ({ hour, index, now, onSet }: { hour: Hour; index: number; now: number; onSet: () => void }) => (
  <li className="max-[74rem]:shrink-0">
    <button type="button" onClick={onSet} aria-current={index === now ? 'time' : undefined}
      className={classes(ITEM, 'min-h-11 max-[74rem]:h-full max-[74rem]:w-64 rounded-[min(var(--round-panel),10px)] px-2 py-1.5 text-[15px] flex-wrap gap-y-0.5',
        index === now ? 'bg-accent text-on-accent' : 'hover:bg-soft', index < now && 'text-known')}>
      <b className="min-w-12 shrink-0 font-display text-[21px]">{hour.at}</b>
      <span className="min-w-0 flex-1 basis-28"><StoryText>{hour.what}</StoryText></span>
      {index < now && <span className="sr-only">, over</span>}
    </button>
  </li>
)

interface Props {
  evening: Evening
  scenes: Scene[]
  timeline: Hour[]
  /** The opening is on screen, not a scene. */
  atOpening: boolean
  hasOpening: boolean
  onOpening: () => void
  onScene: (sceneId: Id) => void
  onElsewhere: () => void
  onHour: (hour: number) => void
}

export const SceneRail = ({ evening, scenes, timeline, atOpening, hasOpening, onOpening, onScene, onElsewhere, onHour }: Props) => (
  <div className="min-w-0 max-[74rem]:col-span-full min-[74rem]:sticky min-[74rem]:top-21 min-[74rem]:max-h-[calc(100dvh-6.25rem)] min-[74rem]:overflow-y-auto min-[74rem]:p-1">
    <nav aria-label="Scenes" data-strip className="relative flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:thin] min-[74rem]:flex-col min-[74rem]:overflow-visible min-[74rem]:p-0">
      {hasOpening && (
        <Entry current={atOpening} onOpen={onOpening}
          art={<span aria-hidden="true" className="grid size-full place-items-center font-display text-heading text-accent">"</span>}>
          The opening
        </Entry>
      )}
      {scenes.map((scene) => (
        <SceneEntry key={scene.id} scene={scene} current={!atOpening && scene.id === evening.currentSceneId}
          visited={evening.visited.includes(scene.id)} onOpen={() => onScene(scene.id)} />
      ))}
      <button type="button" onClick={onElsewhere}
        className={classes(ITEM, 'min-h-12 max-[74rem]:w-45 rounded-[min(var(--round-panel),14px)] border-2 border-dashed border-line bg-panel px-3.5 font-bold hover:border-current')}>
        Somewhere else...
      </button>
    </nav>
    {timeline.length > 0 && (
      <section aria-label="The night, if nobody stops it" className="mt-3 min-[74rem]:mt-5">
        <ol data-strip className="flex gap-1.5 overflow-x-auto rounded-panel bg-panel p-1.5 [scrollbar-width:thin] min-[74rem]:flex-col min-[74rem]:gap-0.5">
          {timeline.map((hour, index) => (
            <HourEntry key={index} hour={hour} index={index} now={evening.hour} onSet={() => onHour(index)} />
          ))}
        </ol>
      </section>
    )}
  </div>
)
