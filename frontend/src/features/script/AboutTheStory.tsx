import type { Campaign } from '@/api/contract'
import { useCampaignEditor } from '@/editing'
import { LanguagePicker } from '@/language'
import { EditableText, SectionTitle } from '@/ui'

export function AboutTheStory({ campaign }: { campaign: Campaign }) {
  const { value, change } = useCampaignEditor(campaign)
  return (
    <div className="min-w-0">
      <SectionTitle icon="scroll">About the story</SectionTitle>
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
        <div>
          <dt className="text-mute">Written in</dt>
          <dd className="mt-1.5">
            <LanguagePicker language={value.language ?? null} onChange={(language) => change({ language })} />
            <p className="mt-2 text-[15px] text-pretty text-mute">Whatever is written for you from now on comes in it. What is already there stays as it is.</p>
          </dd>
        </div>
      </dl>
    </div>
  )
}
