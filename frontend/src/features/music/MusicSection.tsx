import { useState } from 'react'
import type { Campaign, Id, Scene, Track } from '@/api/contract'
import { type Editor, useCampaignEditor } from '@/editing'
import { Button, Icon, SectionTitle } from '@/ui'
import { FindMusic } from './FindMusic'
import type { Setting } from './ideas'
import { suiting } from './offers'
import { Piece } from './Piece'
import { PieceForm } from './PieceForm'
import { type Keeper, usePieces } from './pieces'
import { useIdeas } from './useIdeas'

interface Props { keeper: Keeper; sessionId: Id; sceneId: Id | null; setting: Setting; about: string }

function Music({ keeper, sessionId, sceneId, setting, about }: Props) {
  const pieces = usePieces(keeper)
  const ideas = useIdeas(sessionId, sceneId)
  const [form, setForm] = useState<{ track: Track | null } | null>(null)
  const [finding, setFinding] = useState(false)
  const whole = sceneId === null
  const groups = [
    { during: 'SCENE' as const, name: whole ? 'In any scene' : 'In the scene' },
    { during: 'FIGHT' as const, name: whole ? 'In any fight' : 'In the fight' },
  ].map((group) => ({ ...group, tracks: pieces.tracks.filter(({ during }) => during === group.during) })).filter(({ tracks }) => tracks.length > 0)
  const hasFights = groups.some(({ during }) => during === 'FIGHT')

  return (
    <div className="min-w-0">
      <SectionTitle icon="music">Music</SectionTitle>
      <p className="mt-1 mb-3 text-pretty text-mute">{about}</p>
      <div className="grid gap-4">
        {groups.map(({ during, name, tracks }) => (
          <div key={during}>
            {hasFights && <h3 className="mb-1.5 flex items-center gap-2 font-semibold text-mute">{during === 'FIGHT' && <Icon name="swords" size={18} />}{name}</h3>}
            <ul aria-label={name} className="grid gap-1.5">
              {tracks.map((track) => (
                <Piece key={track.id} track={track} others={suiting({ during, scene: pieces.tracks, story: [] })} onLink={(link) => pieces.edit(track.id, { link })}
                  onChange={() => setForm({ track })} onRemove={() => pieces.remove(track)} />
              ))}
            </ul>
          </div>
        ))}
        {pieces.isFull && <p className="text-[15px] text-mute">Twenty pieces are as many as fit here.</p>}
        <div className="flex flex-wrap gap-2">
          <Button icon="companion" onClick={() => setFinding(true)}>Find music</Button>
          <Button icon="add" onClick={() => setForm({ track: null })} disabled={pieces.isFull}>Add a piece</Button>
        </div>
      </div>
      {form && <PieceForm track={form.track} whole={whole} onClose={() => setForm(null)} onKeep={(draft) => (form.track ? pieces.edit(form.track.id, draft) : pieces.add(draft))} />}
      {finding && <FindMusic title={whole ? 'Music for the story' : 'Music for this scene'} ideas={ideas} setting={setting} pieces={pieces} keepLabel="Keep" onClose={() => setFinding(false)} />}
    </div>
  )
}

/** Nothing at all while the server is older than music. */
export const SceneMusic = ({ editor, sessionId, game }: { editor: Editor<Scene>; sessionId: Id; game: Campaign['game'] }) => {
  const { id, music, mood, atmosphere, fight } = editor.value
  return music && (
    <Music keeper={editor} sessionId={sessionId} sceneId={id} setting={{ game, mood, atmosphere, fight: fight !== null }}
      about="What they hear while they are here. It is offered when you come here in play, and never starts by itself." />
  )
}

export function StoryMusic({ campaign, sessionId }: { campaign: Campaign; sessionId: Id }) {
  const editor = useCampaignEditor(campaign)
  return editor.value.music && (
    <Music keeper={editor} sessionId={sessionId} sceneId={null} setting={{ game: campaign.game, fight: true }}
      about="For the whole story, wherever a scene has no music of its own." />
  )
}
