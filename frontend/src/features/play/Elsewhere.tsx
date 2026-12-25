import type { FormEvent } from 'react'
import { useAssistant } from '@/api/assistant'
import { Button, Dialog, TextField } from '@/ui'

interface Props {
  open: boolean
  typed: string
  onType: (text: string) => void
  onClose: () => void
  onWrite: (brief: string) => void
  onEmpty: (name: string) => void
}

export const Elsewhere = ({ open, typed, onType, onClose, onWrite, onEmpty }: Props) => {
  const helpless = useAssistant().data?.available === false
  const brief = typed.trim()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!brief) return
    if (helpless) onEmpty(brief)
    else onWrite(brief)
  }
  return (
    <Dialog open={open} onClose={onClose} title="Where are they going?">
      <p className="mb-4 text-mute">
        {helpless ? 'You get an empty place to fill in yourself.' : "You'll get a full scene to read, with things to look at and people who could be there."}
      </p>
      <form onSubmit={submit} className="grid gap-4">
        <TextField label="Place" hideLabel value={typed} onChange={onType} autoFocus autoComplete="off" placeholder="The foreman's flat" />
        <div className="flex flex-wrap gap-2.5">
          <Button type="submit" look="go" disabled={!brief}>Take them there</Button>
          {!helpless && <Button disabled={!brief} onClick={() => onEmpty(brief)}>Without words</Button>}
          <Button onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  )
}
