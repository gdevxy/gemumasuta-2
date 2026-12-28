import { type FormEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { type Choice, useAiSources, useChooseSources, useKeepKey, useRemoveKey } from '@/api/ai'
import { explain } from '@/api/client'
import type { AiProvider, AiSources } from '@/api/contract'
import { type Brand, BrandMark, Button, classes, Dialog, ErrorNote, Icon, IconButton, type IconName, Segments, TextField, Tile, useToast } from '@/ui'

type Source = AiSources['providers'][number]

const BRANDS: Record<AiProvider, Brand> = { GEMINI: 'gemini', OPENAI: 'openai' }

const WHERE_KEYS_ARE_MADE: Record<AiProvider, { place: string; address: string; note: string }> = {
  GEMINI: { place: 'Google AI Studio', address: 'https://aistudio.google.com/apikey', note: 'Google may ask you to turn on billing before it paints.' },
  OPENAI: { place: 'OpenAI', address: 'https://platform.openai.com/api-keys', note: 'OpenAI may ask you to verify your organisation before it paints.' },
}

export function Keys() {
  const sources = useAiSources()
  if (sources.isPending) return <p role="status" className="min-h-40 text-mute">Fetching your keys</p>
  if (!sources.data) return <ErrorNote error={sources.error} title="Your keys didn't load" onRetry={() => void sources.refetch()} />
  return (
    <>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {sources.data.providers.map((source) => <SourceRow key={source.provider} source={source} sources={sources.data} />)}
      </ul>
      <Choices sources={sources.data} />
    </>
  )
}

function SourceRow({ source, sources }: { source: Source; sources: AiSources }) {
  const { provider, name, keyEnding } = source
  const [open, setOpen] = useState<'key' | 'removal' | null>(null)
  const change = useRef<HTMLButtonElement>(null)
  const close = () => {
    flushSync(() => setOpen(null))
    change.current?.focus()
  }
  return (
    <li className="rounded-panel bg-panel p-3.5">
      <div className="flex min-h-12 items-center gap-3 sm:gap-4.5">
        <Tile brand={BRANDS[provider]} connected={keyEnding !== null} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-bold">{name}</h3>
          {keyEnding ? <KeyEnding ending={keyEnding} /> : <p className="leading-snug text-mute">Not connected</p>}
        </div>
        {open !== 'key' && (
          <div className={classes('flex shrink-0 items-center sm:gap-1.5', keyEnding && 'max-sm:-mr-1.5')}>
            <Button ref={change} className="max-sm:px-3" aria-label={keyEnding ? `Replace the key for ${name}` : `Add a key for ${name}`} onClick={() => setOpen('key')}>
              {!keyEnding && <span className="max-sm:hidden"><Icon name="key" /></span>}{keyEnding ? 'Replace' : 'Add a key'}
            </Button>
            {keyEnding && <IconButton icon="remove" label={`Remove the key for ${name}`} onClick={() => setOpen('removal')} />}
          </div>
        )}
      </div>
      {open === 'key' && <KeyForm source={source} onClose={close} />}
      {open === 'removal' && (
        <RemoveKey source={source} consequence={afterRemoving(provider, sources)} onClose={() => setOpen(null)} onRemoved={close} />
      )}
    </li>
  )
}

/** Reads like a secret, and is said in words to those who listen. */
const KeyEnding = ({ ending }: { ending: string }) => (
  <p className="flex items-center gap-1.5 leading-snug">
    <span className="text-known"><Icon name="lock" size={16} /></span>
    <span className="sr-only">Key ending in {ending}</span>
    <span aria-hidden="true" className="flex items-center gap-1.5"><span className="tracking-[.12em] text-mute">••••</span><span className="font-semibold tracking-wide">{ending}</span></span>
  </p>
)

function KeyForm({ source: { provider, name }, onClose }: { source: Source; onClose: () => void }) {
  const { keep, clear, trying, error } = useKeepKey(provider)
  const [key, setKey] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const { place, address, note } = WHERE_KEYS_ARE_MADE[provider]

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const typed = key.trim()
    if (!typed || trying) return
    if (await keep(typed)) {
      setKey('')
      onClose()
    } else {
      field.current?.focus()
    }
  }
  const type = (text: string) => {
    setKey(text)
    if (error) clear()
  }
  return (
    <form onSubmit={(event) => void submit(event)} onKeyDown={(event) => { if (event.key === 'Escape' && !trying) onClose() }} className="mt-3.5 grid gap-4 border-t border-line px-1 pt-4 pb-1.5">
      <TextField ref={field} label={`Your ${name} key`} type="password" autoComplete="off" autoFocus readOnly={trying} value={key} onChange={type}
        error={error ? explain(error) : undefined} className="max-w-[560px]" />
      <div className="text-mute">
        <a href={address} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-current">Make a key at {place}<Icon name="outside" size={17} /></a>
        <p className="text-pretty">{note}</p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" look="go" disabled={!key.trim() || trying}>{trying ? 'Trying it' : 'Keep this key'}</Button>
        <Button onClick={onClose} disabled={trying}>Cancel</Button>
      </div>
    </form>
  )
}

const afterRemoving = (provider: AiProvider, { providers, painting, writing }: AiSources) => {
  const other = providers.find((source) => source.provider !== provider && source.keyEnding)
  if (!other) return 'Nothing is painted or written for you until you add a key again. What you already have stays.'
  const work = [painting === provider && 'paints', writing === provider && 'writes'].filter(Boolean).join(' and ')
  return work ? `${other.name} ${work} for you from now on.` : `${other.name} goes on painting and writing for you.`
}

function RemoveKey({ source: { provider, name }, consequence, onClose, onRemoved }: { source: Source; consequence: string; onClose: () => void; onRemoved: () => void }) {
  const removeKey = useRemoveKey()
  const remove = () =>
    removeKey.mutate(provider, { onSuccess: onRemoved })
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Remove your ${name} key?`}
      actions={
        <>
          <Button look="go" onClick={remove} disabled={removeKey.isPending}>Remove it</Button>
          <Button onClick={onClose}>Keep it</Button>
        </>
      }
    >
      <p>{consequence}</p>
      {removeKey.isError && <ErrorNote error={removeKey.error} className="mt-4 bg-transparent! p-0!" />}
    </Dialog>
  )
}

function Choices({ sources }: { sources: AiSources }) {
  const choose = useChooseSources()
  const toast = useToast()
  const { painting, writing } = sources
  const connected = sources.providers.filter(({ keyEnding }) => keyEnding)
  if (connected.length < 2) return null
  const save = (choice: Partial<Choice>) =>
    choose.mutate({ painting, writing, ...choice }, { onError: (error) => toast(`Not saved. ${explain(error)}`) })
  return (
    <div className="grid gap-x-6 gap-y-4 rounded-panel bg-panel p-4.5 pt-3.5 sm:grid-cols-2">
      <Choose icon="brush" legend="Paint with" among={connected} chosen={painting} onChoose={(provider) => save({ painting: provider })} />
      <Choose icon="pen" legend="Write with" among={connected} chosen={writing} onChoose={(provider) => save({ writing: provider })} />
    </div>
  )
}

function Choose({ icon, legend, among, chosen, onChoose }: { icon: IconName; legend: string; among: Source[]; chosen: AiProvider | null; onChoose: (provider: AiProvider) => void }) {
  return (
    <Segments legend={<><span className="text-mute"><Icon name={icon} size={19} /></span>{legend}</>} chosen={chosen} onChoose={onChoose}
      segments={among.map(({ provider, name }) => ({ value: provider, name, mark: <BrandMark of={BRANDS[provider]} className="size-4.5" /> }))} />
  )
}
