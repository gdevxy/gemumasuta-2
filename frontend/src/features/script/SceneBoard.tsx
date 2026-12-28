import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Id, Person, Scene, SceneDraft, Session } from '@/api/contract'
import { useAddScene } from '@/api/script'
import { useStory } from '@/app/story'
import { useRemoval } from '@/editing'
import { Button, classes, Drawer, ErrorNote, Icon, PictureCard, Portrait, SceneArt, StoryText, useWorld } from '@/ui'
import { moveItem } from '@/ui/lists'
import { FightReady, SceneFacts } from '@/writing/SceneFacts'
import { WriteScene } from './WriteScene'

const BLANK: Omit<SceneDraft, 'mood'> = {
  name: '',
  place: '',
  atmosphere: null,
  readAloud: [''],
  lookCloser: [],
  notes: [],
  people: [],
  secrets: [],
  moments: [],
  fight: null,
}

const BACKWARD = ['ArrowLeft', 'ArrowUp']
const FORWARD = ['ArrowRight', 'ArrowDown']

export function SceneBoard({ session, scenes, onReorder }: { session: Session; scenes: Scene[]; onReorder: (order: Id[]) => void }) {
  const { world } = useStory()
  const { isRemoved } = useRemoval()
  const [dragged, setDragged] = useState<Id | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const board = useRef<HTMLUListElement>(null)
  const ids = scenes.map(({ id }) => id)
  const people = world.people.filter(({ id }) => !isRemoved(id))

  const move = (id: Id, to: number) => {
    const from = ids.indexOf(id)
    if (from === to || to < 0 || to >= ids.length) return
    onReorder(moveItem(ids, from, to))
    setAnnouncement(`${scenes[from]?.name || 'Scene'} is now number ${to + 1} of ${ids.length}`)
  }

  const dragOver = (event: PointerEvent) => {
    if (!dragged) return
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-scene]')
    if (target?.dataset.scene && board.current?.contains(target)) move(dragged, ids.indexOf(target.dataset.scene))
  }

  return (
    <section>
      <h2 className="sr-only">Scenes</h2>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <ul ref={board} className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {scenes.map((scene, index) => (
          <li key={scene.id} data-scene={scene.id} className={classes('grid transition-opacity', dragged === scene.id && 'opacity-45')}>
            <SceneCard
              sessionId={session.id}
              scene={scene}
              people={people.filter(({ id }) => scene.people.includes(id))}
              handle={
                <MoveHandle
                  name={scene.name || 'this scene'}
                  onStep={(step) => move(scene.id, index + step)}
                  onGrab={() => setDragged(scene.id)}
                  onDrag={dragOver}
                  onDrop={() => setDragged(null)}
                />
              }
            />
          </li>
        ))}
        <li className="grid">
          <AddScene sessionId={session.id} first={scenes.length === 0} />
        </li>
      </ul>
    </section>
  )
}

function SceneCard({ sessionId, scene, people, handle }: { sessionId: Id; scene: Scene; people: Person[]; handle: React.ReactNode }) {
  const details = scene.lookCloser.map(({ what }) => what).filter(Boolean).join(', ')
  return (
    <PictureCard
      to={`/sessions/${sessionId}/scenes/${scene.id}`}
      art={<SceneArt size="medium" mood={scene.mood} atmosphere={scene.atmosphere} pictureId={scene.pictureId} seed={scene.id} />}
      title={<StoryText or="Untitled scene">{scene.name}</StoryText>}
      className="min-h-(--card-height) pt-14"
      actions={handle}
    >
      {scene.place && <p className="mt-1"><StoryText>{scene.place}</StoryText></p>}
      {details && (
        <p className="flex items-center gap-1.5 text-mute">
          <Icon name="look" size={17} />
          <span className="sr-only">To look at: </span>
          <span className="line-clamp-1"><StoryText>{details}</StoryText></span>
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-1">
        {people.map((person) => (
          <span key={person.id} title={person.name}>
            <Portrait person={person} className="h-11 w-[38px]" />
            <span className="sr-only">{person.name}</span>
          </span>
        ))}
        <SceneFacts scene={scene} className={classes('min-h-11 items-center', people.length > 0 && 'ml-2')} />
      </div>
      {scene.fight && <FightReady className="absolute top-2.5 left-2.5" />}
    </PictureCard>
  )
}

function MoveHandle({
  name,
  onStep,
  onGrab,
  onDrag,
  onDrop,
}: {
  name: string
  onStep: (step: number) => void
  onGrab: () => void
  onDrag: (event: PointerEvent) => void
  onDrop: () => void
}) {
  const step = (event: KeyboardEvent) => {
    const direction = BACKWARD.includes(event.key) ? -1 : FORWARD.includes(event.key) ? 1 : 0
    if (!direction) return
    event.preventDefault()
    onStep(direction)
  }
  return (
    <button
      type="button"
      aria-label={`Move ${name}. Use the arrow keys, or drag`}
      title="Drag to change the order"
      onKeyDown={step}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        onGrab()
      }}
      onPointerMove={onDrag}
      onPointerUp={onDrop}
      onPointerCancel={onDrop}
      className="inline-grid size-11 cursor-grab touch-none place-items-center rounded-control bg-sheet text-ink select-none active:cursor-grabbing"
    >
      <Icon name="grip" />
    </button>
  )
}

function AddScene({ sessionId, first }: { sessionId: Id; first: boolean }) {
  const addScene = useAddScene(sessionId)
  const navigate = useNavigate()
  const [writing, setWriting] = useState(false)

  const add = (scene: SceneDraft) =>
    addScene.mutate(scene, { onSuccess: ({ id }) => navigate(`/sessions/${sessionId}/scenes/${id}`) })

  const { front } = useWorld()
  return (
    <div className="flex min-h-[220px] flex-col justify-end gap-3 rounded-panel bg-panel p-5">
      <h3 className="font-display text-title">{first ? 'Where does it start?' : 'One more place'}</h3>
      <p className="text-mute">A scene is a place or a situation. Your players can walk into it at any time.</p>
      <div className="flex flex-wrap gap-2.5">
        <Button look={first ? 'go' : 'plain'} icon="pen" onClick={() => setWriting(true)}>
          Write me a scene
        </Button>
        <Button icon="add" onClick={() => add({ ...BLANK, mood: front })} disabled={addScene.isPending}>
          Empty scene
        </Button>
      </div>
      {addScene.isError && !writing && <ErrorNote error={addScene.error} className="p-0!" />}
      <Drawer open={writing} onClose={() => setWriting(false)} title="Write me a scene">
        <WriteScene sessionId={sessionId} onKeep={add} keeping={addScene.isPending} error={addScene.error} />
      </Drawer>
    </div>
  )
}
