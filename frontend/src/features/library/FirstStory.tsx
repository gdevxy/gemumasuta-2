import { ButtonLink } from '@/ui'

export function FirstStory() {
  return (
    <section className="grid gap-6 bg-panel p-6 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-end">
      <div>
        <h2 className="font-display text-[clamp(34px,4vw,60px)]">Start with one idea</h2>
        <p className="mt-3 max-w-[620px] text-read text-mute">
          One sentence is enough. You get five questions, and then a whole session to read, change and make your own.
        </p>
      </div>
      <ButtonLink to="/new" look="go" icon="add" className="min-h-14 justify-self-start px-7 text-lg">
        New story
      </ButtonLink>
    </section>
  )
}
