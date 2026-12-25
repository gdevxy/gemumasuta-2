import type { Campaign } from '@/api/contract'
import { useCampaignEditor } from '@/editing'
import { EditableText } from '@/ui'

export function AboutTheStory({ campaign }: { campaign: Campaign }) {
  const { value, change } = useCampaignEditor(campaign)
  return (
    <div>
      <h2 className="font-display text-title">About the story</h2>
      <dl className="mt-3 grid gap-4 rounded-panel bg-panel p-5">
        <div>
          <dt className="text-mute">Title</dt>
          <dd>
            <EditableText singleLine label="Title of the story" value={value.title} onChange={(title) => change({ title })} className="font-display text-heading" />
          </dd>
        </div>
        <div>
          <dt className="text-mute">What it is about</dt>
          <dd>
            <EditableText label="What the story is about" value={value.premise} onChange={(premise) => change({ premise })} />
          </dd>
        </div>
        <div>
          <dt className="text-mute">How it should feel</dt>
          <dd>
            <EditableText label="How the story should feel" value={value.tone} onChange={(tone) => change({ tone })} />
          </dd>
        </div>
      </dl>
    </div>
  )
}
