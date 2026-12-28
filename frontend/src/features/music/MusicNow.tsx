import { useEffect, useMemo, useState } from 'react'
import type { Id, Scene, Track } from '@/api/contract'
import { useStory } from '@/app/story'
import { useCampaignEditor, useSceneEditor } from '@/editing'
import { Button, Drawer, Icon, SectionTitle } from '@/ui'
import { useMusicAtHand } from './atHand'
import { FindMusic } from './FindMusic'
import { offerFor, suiting } from './offers'
import { Piece } from './Piece'
import { type Pieces, usePieces } from './pieces'
import { Sleeve } from './Sleeve'
import { useIdeas } from './useIdeas'

interface Here { sessionId: Id; scene: Scene; during: Track['during'] }

function useMusicHere({ sessionId, scene: known }: Here) {
  const { campaign } = useStory().world
  const scene = useSceneEditor(sessionId, known)
  const story = useCampaignEditor(campaign)
  return { scene: scene.value, story: story.value, ofScene: usePieces(scene), ofStory: usePieces(story), isKnown: Boolean(scene.value.music && story.value.music) }
}

const Group = ({ name, pieces, during, others }: { name: string; pieces: Pieces; during: Track['during']; others: Track[] }) => {
  const tracks = suiting({ during, scene: pieces.tracks, story: [] })
  return tracks.length > 0 && (
    <div>
      <h3 className="mb-1.5 font-semibold text-mute in-data-[game=paranoia-perfect]:w-fit in-data-[game=paranoia-perfect]:rounded-control in-data-[game=paranoia-perfect]:bg-panel in-data-[game=paranoia-perfect]:px-3">{name}</h3>
      <ul aria-label={name} className="grid gap-1.5">
        {tracks.map((track) => <Piece key={track.id} track={track} others={others} onLink={(link) => pieces.edit(track.id, { link })} />)}
      </ul>
    </div>
  )
}

function Lists({ here }: { here: Here }) {
  const { sessionId, during } = here
  const { scene, story, ofScene, ofStory } = useMusicHere(here)
  const ideas = useIdeas(sessionId, scene.id)
  const [finding, setFinding] = useState(false)
  const others = suiting({ during, scene: ofScene.tracks, story: ofStory.tracks })
  return (
    <div className="grid gap-4">
      <Group name="For this place" pieces={ofScene} during={during} others={others} />
      <Group name="From the story" pieces={ofStory} during={during} others={others} />
      <Button icon="companion" className="justify-self-start bg-panel!" onClick={() => setFinding(true)}>{others.length > 0 ? 'Something else' : 'Find music'}</Button>
      {finding && (
        <FindMusic title="Music for right now" ideas={ideas} pieces={ofScene} keepLabel="Keep with this scene" onClose={() => setFinding(false)}
          setting={{ game: story.game, mood: scene.mood, atmosphere: scene.atmosphere, fight: during === 'FIGHT' || scene.fight !== null }} />
      )}
    </div>
  )
}

/** The music of the place they are in, within reach while playing. */
export const MusicNow = (here: Here) => here.scene.music && (
  <section aria-label="Music">
    <SectionTitle icon="music" className="near-title">Music</SectionTitle>
    <Lists key={here.scene.id} here={here} />
  </section>
)

/** The same behind a button, for where the map needs the room. */
export function MusicButton(here: Here) {
  const { playing } = useMusicAtHand()
  const [open, setOpen] = useState(false)
  const [before, setBefore] = useState(playing)
  if (before !== playing) {
    setBefore(playing)
    if (playing) setOpen(false)
  }
  return here.scene.music && (
    <>
      <Button icon="music" className="bg-panel!" onClick={() => setOpen(true)}>Music</Button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Music"><Lists here={here} /></Drawer>
    </>
  )
}

/** Asks once in every place whether to change the music. Nothing changes by itself. */
export function MusicOffer({ className, ...here }: Here & { className?: string }) {
  const { playing, play, arrive, decide, undecided } = useMusicAtHand()
  const { ofScene, ofStory, isKnown } = useMusicHere(here)
  const { during } = here
  const place = `${here.scene.id} ${during}`
  const scene = ofScene.tracks
  const story = ofStory.tracks
  const all = useMemo(() => suiting({ during, scene, story }), [during, scene, story])
  useEffect(() => arrive(place, all), [arrive, place, all])

  const offer = isKnown && undecided === place ? offerFor({ during, scene, story }, playing) : null
  return (
    <div role="status" className={offer ? className : undefined}>
      {offer && (
        <div className="flex animate-[rise_.3s] flex-wrap items-center gap-x-4 gap-y-3 rounded-panel border border-line bg-sheet p-3">
          <Sleeve track={offer.track} className="size-13" />
          <div className="min-w-0 flex-1 basis-44 leading-snug [overflow-wrap:anywhere]">
            <p className="flex items-center gap-1.5 text-[15px] font-semibold text-mute"><Icon name={during === 'FIGHT' ? 'swords' : 'music'} size={17} />{offer.reason}</p>
            <p className="font-bold">{offer.track.title}{offer.track.by && <span className="font-medium text-mute">, {offer.track.by}</span>}</p>
          </div>
          <div className="flex gap-1.5">
            <Button look="go" icon="play" onClick={() => play(offer.track, all)}>{playing ? 'Change to it' : 'Play it'}</Button>
            <Button look="quiet" className="px-3" onClick={decide}>Not now</Button>
          </div>
        </div>
      )}
    </div>
  )
}
