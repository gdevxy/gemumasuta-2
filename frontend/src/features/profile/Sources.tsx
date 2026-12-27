import { type FormEvent, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocation } from 'react-router'
import { type Choice, useAiSources, useChooseSources, useKeepKey, useRemoveKey } from '@/api/ai'
import { explain } from '@/api/client'
import type { AiProvider, AiSources } from '@/api/contract'
import { Button, classes, Dialog, ErrorNote, TextField, useToast } from '@/ui'

type Source = AiSources['providers'][number]

const WHERE_KEYS_ARE_MADE: Record<AiProvider, { place: string; address: string; note: string }> = {
  GEMINI: { place: 'Google AI Studio', address: 'https://aistudio.google.com/apikey', note: 'Google may ask you to turn on billing before it paints.' },
  OPENAI: { place: 'OpenAI', address: 'https://platform.openai.com/api-keys', note: 'OpenAI may ask you to verify your organisation before it paints.' },
}

export function Sources() {
  const sources = useAiSources()
  const { hash } = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (hash === '#sources') heading.current?.focus({ preventScroll: true })
  }, [hash])

  return (
    <section aria-labelledby="sources" className={classes('mt-14 max-w-[820px]', sources.isPending && 'min-h-dvh')}>
      <h2 id="sources" ref={heading} tabIndex={-1} className="scroll-mt-6 font-display text-title outline-none">Your picture and writing sources</h2>
      <p className="mt-1 mb-4 max-w-[680px] text-pretty text-mute">
        Portraits are painted and texts are written with your own key. Whoever made the key bills you for each use, apart from any subscription you have there.
      </p>
      {sources.isPending && <p role="status" className="text-mute">Fetching your sources</p>}
      {sources.isError && !sources.data && <ErrorNote error={sources.error} title="Your sources didn't load" onRetry={() => void sources.refetch()} />}
      {sources.data && (
        <>
          <ul className="grid gap-2">
            {sources.data.providers.map((source) => <SourceRow key={source.provider} source={source} sources={sources.data} />)}
          </ul>
          <Choices sources={sources.data} />
        </>
      )}
    </section>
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
    <li className="rounded-panel bg-panel p-3.5 pl-5">
      <div className="flex min-h-[46px] flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-40">
          <h3 className="text-lg font-bold">{name}</h3>
          <p className="text-mute">{keyEnding ? <>Key ending in <span className="font-semibold text-ink">{keyEnding}</span></> : 'Not connected'}</p>
        </div>
        {open !== 'key' && (
          <div className="flex gap-2.5">
            <Button ref={change} aria-label={keyEnding ? `Replace the key for ${name}` : `Add a key for ${name}`} onClick={() => setOpen('key')}>
              {keyEnding ? 'Replace' : 'Add a key'}
            </Button>
            {keyEnding && <Button aria-label={`Remove the key for ${name}`} onClick={() => setOpen('removal')}>Remove</Button>}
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
    <form onSubmit={(event) => void submit(event)} onKeyDown={(event) => { if (event.key === 'Escape' && !trying) onClose() }} className="mt-3 grid gap-4 border-t border-line pt-4 pr-1.5 pb-1.5">
      <TextField ref={field} label={`Your ${name} key`} type="password" autoComplete="off" autoFocus readOnly={trying} value={key} onChange={type}
        error={error ? explain(error) : undefined} className="max-w-[560px]" />
      <div className="text-mute">
        <a href={address} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">Make a key at {place}</a>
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
      {removeKey.isError && <ErrorNote error={removeKey.error} className="mt-4 px-0!" />}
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
    <div className="mt-2 flex flex-wrap gap-x-10 gap-y-4 rounded-panel bg-panel p-5 pt-4">
      <Choose legend="Paint with" among={connected} chosen={painting} onChoose={(provider) => save({ painting: provider })} />
      <Choose legend="Write with" among={connected} chosen={writing} onChoose={(provider) => save({ writing: provider })} />
    </div>
  )
}

function Choose({ legend, among, chosen, onChoose }: { legend: string; among: Source[]; chosen: AiProvider | null; onChoose: (provider: AiProvider) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {among.map(({ provider, name }) => (
          <label key={provider} className={classes(
            'relative inline-flex min-h-11 cursor-pointer items-center rounded-control px-5 font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)',
            provider === chosen ? 'bg-ink text-ground' : 'bg-soft hover:bg-soft-strong',
          )}>
            <input type="radio" name={legend} className="sr-only" checked={provider === chosen} onChange={() => onChoose(provider)} />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
