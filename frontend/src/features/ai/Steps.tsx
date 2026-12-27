import { type ReactNode, useState } from 'react'
import { type Brand, BrandMark, CopyField, Icon, Segments } from '@/ui'

type Assistant = 'claude' | 'chatgpt' | 'claude-code' | 'another'

const MARKS: Partial<Record<Assistant, Brand>> = { claude: 'claude', chatgpt: 'openai', 'claude-code': 'claude-code' }
const NAMES: Record<Assistant, string> = { claude: 'Claude', chatgpt: 'ChatGPT', 'claude-code': 'Claude Code', another: 'Another' }
const ASSISTANTS = (Object.keys(NAMES) as Assistant[]).map((value) => {
  const brand = MARKS[value]
  return { value, name: NAMES[value], mark: brand ? <BrandMark of={brand} className="size-4.5" /> : <Icon name="plug" size={18} /> }
})

const address = `${window.location.origin}/mcp`
const Address = () => <CopyField text={address} label="Copy the address" className="mt-2.5" />

const Outside = ({ to, children }: { to: string; children: ReactNode }) => (
  <a href={to} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-bold underline decoration-line decoration-2 underline-offset-4 hover:decoration-current">
    {children}<Icon name="outside" size={17} /><span className="sr-only">, in a new tab</span>
  </a>
)

const ALLOW = 'Allow it when Gemumasuta asks.'

const STEPS: Record<Assistant, ReactNode[]> = {
  claude: [
    <><Outside to="https://claude.ai/customize/connectors">Open Claude's connectors</Outside><p>Choose "Add", then "Add custom connector".</p></>,
    <>Paste this address, then choose "Continue" and "Add".<Address /></>,
    ALLOW,
  ],
  chatgpt: [
    <><Outside to="https://chatgpt.com/plugins">Open ChatGPT's plugins</Outside><p>Press the plus button and choose "Add custom MCP server".</p></>,
    <>Give it a name and paste this address under "Connection".<Address /></>,
    ALLOW,
  ],
  'claude-code': [
    <>Run this in your terminal.<CopyField text={`claude mcp add --transport http gemumasuta ${address}`} label="Copy the command" className="mt-2.5" /></>,
    <>Start Claude Code, type this and choose gemumasuta to sign in.<CopyField text="/mcp" label="Copy /mcp" className="mt-2.5 max-w-60" /></>,
    ALLOW,
  ],
  another: [
    <>Add this address to your assistant as a remote MCP server.<Address /></>,
    ALLOW,
  ],
}

/** Only the way of the assistant that was chosen. */
export function Steps() {
  const [assistant, setAssistant] = useState<Assistant>('claude')
  return (
    <div className="grid gap-6 pt-1">
      <Segments legend="Which one do you use?" segments={ASSISTANTS} chosen={assistant} onChoose={setAssistant} className="grid-cols-2 sm:grid-cols-4" />
      <ol key={assistant} aria-label={`How to connect ${assistant === 'another' ? 'another assistant' : NAMES[assistant]}`} className="grid animate-[fade_.25s] gap-5">
        {STEPS[assistant].map((step, index) => (
          <li key={index} className="grid grid-cols-[30px_minmax(0,1fr)] gap-3.5">
            <span aria-hidden="true" className="grid size-7.5 place-items-center rounded-full bg-soft text-[15px] font-bold">{index + 1}</span>
            <div className="min-w-0 pt-0.5 text-pretty has-[>a]:-mt-1.5">{step}</div>
          </li>
        ))}
      </ol>
    </div>
  )
}
