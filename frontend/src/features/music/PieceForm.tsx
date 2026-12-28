import { type FormEvent, useId, useState } from 'react'
import type { Track } from '@/api/contract'
import { Button, Dialog, Icon, Segments, TextField } from '@/ui'
import { nameOf, readLink, untitled } from './links'
import type { PieceDraft } from './pieces'
import { ProviderMark } from './ProviderMark'

const LONGEST_NAME = 200
const LONGEST_WHY = 500

const looksLikeLink = (text: string) => /^https?:|^www\.|^[^\s/]+\.[a-z]{2,}\//i.test(text.trim())

interface Props {
  /** The piece as it is, or null for a new one. */
  track: Track | null
  whole: boolean
  onKeep: (draft: PieceDraft) => void
  onClose: () => void
}

/** Adds a piece by its name or by its address, whichever is at hand. */
export function PieceForm({ track, whole, onKeep, onClose }: Props) {
  const form = useId()
  const [address, setAddress] = useState(track?.link ?? '')
  const [title, setTitle] = useState(track?.title ?? '')
  const [by, setBy] = useState(track?.by ?? '')
  const [why, setWhy] = useState(track?.why ?? '')
  const [during, setDuring] = useState<Track['during']>(track?.during ?? 'SCENE')
  const link = readLink(address)
  const isWrong = address.trim() !== '' && !link && (looksLikeLink(address) || address.includes(' '))

  const paste = (text: string) => {
    setAddress(text)
    const read = readLink(text)
    if (!read) return
    const name = nameOf(read)
    if (!title.trim() && name.title) setTitle(name.title)
    if (!by.trim() && name.by) setBy(name.by)
  }
  const name = title.trim() || (link ? untitled(link) : '')
  const isReady = name !== '' && (address.trim() === '' || link !== null)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!isReady) return
    onKeep({ title: name.slice(0, LONGEST_NAME), by: by.trim(), why: why.trim(), link: link?.address ?? null, during })
    onClose()
  }

  return (
    <Dialog open onClose={onClose} title={track ? 'Change this piece' : 'Add a piece'}
      actions={<><Button look="go" type="submit" form={form} disabled={!isReady}>{track ? 'Keep it so' : 'Add it'}</Button><Button onClick={onClose}>Cancel</Button></>}>
      <form id={form} onSubmit={submit} className="grid gap-4.5">
        <div>
          <TextField label="Its address, if you have it" placeholder="https://" inputMode="url" autoComplete="off" value={address} onChange={paste}
            error={isWrong ? 'Copy the whole address of the page. It begins with https://' : undefined}
            hint={link ? undefined : 'From YouTube or Spotify, and it plays right here. Anything else opens in a tab of its own.'} />
          {link && (
            <p role="status" className="mt-2 flex items-center gap-2 text-[15px] font-semibold text-known">
              {link.player ? <ProviderMark of={link.player.by} /> : <Icon name="outside" size={18} />}
              {link.player ? `${untitled(link)}. It plays right here.` : `It opens at ${link.host}, in a tab of its own.`}
            </p>
          )}
        </div>
        <TextField label="Title" placeholder={link ? untitled(link) : 'What it is called'} value={title} onChange={setTitle} maxLength={LONGEST_NAME} />
        <TextField label="Who it is by" value={by} onChange={setBy} maxLength={LONGEST_NAME} />
        <TextField label="What it is good for" placeholder={whole ? 'Whenever they travel' : 'When the lights go out'} value={why} onChange={setWhy} maxLength={LONGEST_WHY} />
        <Segments legend="When it plays" chosen={during} onChoose={setDuring}
          segments={[{ value: 'SCENE', name: whole ? 'In any scene' : 'In the scene' }, { value: 'FIGHT', name: whole ? 'In any fight' : 'In the fight', mark: <Icon name="swords" size={18} /> }]} />
      </form>
    </Dialog>
  )
}
