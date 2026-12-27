import { useAiSources } from '@/api/ai'
import { useConnections } from '@/api/connection'
import { PageBar } from '@/app/PageBar'
import { Section } from '@/app/Section'
import { Backdrop } from '@/ui'
import { Assistant } from './Assistant'
import { Keys } from './Keys'

export function MyAiPage() {
  const sources = useAiSources()
  const connections = useConnections()
  const settled = !sources.isPending && !connections.isPending
  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <PageBar />
      <main className="gutter pb-20">
        <div className="mx-auto max-w-[1080px]">
          <h1 className="pt-[clamp(8px,3vh,32px)] font-display text-hero">My AI</h1>
          <p className="mt-3 text-read text-pretty text-mute">Two ways to bring your own AI. Use one, both or neither.</p>
          <Section id="keys" title="In Gemumasuta" settled={settled}
            line="Your own key paints portraits and writes texts here, and Google or OpenAI bills you for each use, apart from any subscription.">
            <Keys />
          </Section>
          <Section id="assistant" title="In your own assistant" settled={settled}
            line="Claude or ChatGPT reads your stories from its own app, paid by the subscription you already have. It can suggest new ones, and changes to those you have. Nothing changes until you keep it.">
            <Assistant />
          </Section>
        </div>
      </main>
    </div>
  )
}
