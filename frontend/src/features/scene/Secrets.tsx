import type { Id } from '@/api/contract'
import { useCurrentSession, useStory } from '@/app/story'
import { useRemoval } from '@/editing'
import { CheckRow, classes, Icon, SectionTitle, StoryText } from '@/ui'

function chanceNote(here: boolean, elsewhere: number) {
  if (here && elsewhere === 0) return { text: 'This is the only chance', risky: true }
  if (!here && elsewhere === 0) return { text: 'No scene gives it away', risky: true }
  return { text: elsewhere === 1 ? 'In 1 other scene' : `In ${elsewhere} other scenes`, risky: false }
}

export function Secrets({ sceneId, chosen, onChange }: { sceneId: Id; chosen: Id[]; onChange: (secrets: Id[]) => void }) {
  const { world } = useStory()
  const { scenes } = useCurrentSession()
  const { isRemoved } = useRemoval()
  const secrets = world.secrets.filter(({ id }) => !isRemoved(id))
  const others = scenes.filter(({ id }) => id !== sceneId && !isRemoved(id))

  return (
    <div>
      <SectionTitle icon="lock" className="mb-3 font-display text-title">What can come out</SectionTitle>
      {secrets.length === 0 ? (
        <p className="text-mute">Your story has no secrets yet. Write them down on the script page.</p>
      ) : (
        <ul className="rounded-panel bg-panel px-3 py-1">
          {secrets.map(({ id, text }) => {
            const here = chosen.includes(id)
            const note = chanceNote(here, others.filter((scene) => scene.secrets.includes(id)).length)
            return (
              <li key={id} className="border-b border-line last:border-0">
                <CheckRow checked={here} onChange={(checked) => onChange(checked ? [...chosen, id] : chosen.filter((other) => other !== id))}>
                  <span className="block leading-snug"><StoryText>{text}</StoryText></span>
                  <span className={classes('flex items-center gap-1.5 text-[15px]', note.risky ? 'font-bold text-warn' : 'text-mute')}>
                    {note.risky && <Icon name="alert" size={17} />}{note.text}
                  </span>
                </CheckRow>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
