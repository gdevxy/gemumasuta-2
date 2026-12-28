import { type SubmitEvent, useId, useRef, useState } from 'react'
import { useDeleteAccount } from '@/api/identity'
import { useGoodbye, useLeavePage } from '@/app/goodbye'
import { Section } from '@/app/Section'
import { Button, Dialog, ErrorNote, TextField, useToast } from '@/ui'

const WORD = 'delete'

export function DeleteAccount() {
  const [asking, setAsking] = useState(false)
  return (
    <Section id="delete" title="Delete account" line="It goes for good, with everything in it.">
      <Button icon="remove" className="justify-self-start" onClick={() => setAsking(true)}>Delete my account</Button>
      {asking && <Farewell onClose={() => setAsking(false)} />}
    </Section>
  )
}

function Farewell({ onClose }: { onClose: () => void }) {
  const form = useId()
  const sent = useRef(false)
  const [typed, setTyped] = useState('')
  const deletion = useDeleteAccount()
  const leavePage = useLeavePage()
  const sayGoodbye = useGoodbye()
  const toast = useToast()
  const { isPending } = deletion
  const sure = typed.trim().toLowerCase() === WORD

  const submit = async (event: SubmitEvent) => {
    event.preventDefault()
    if (!sure || sent.current) return
    sent.current = true
    const deletedNow = await deletion.mutateAsync().catch(() => null)
    sent.current = false
    if (deletedNow === null) return
    if (!deletedNow) return void await leavePage({ signedOutBeforeDeleting: true })
    await sayGoodbye()
    toast('Your account is deleted, with everything in it')
  }
  return (
    <Dialog
      open
      onClose={() => { if (!isPending) onClose() }}
      title="Delete your account?"
      actions={
        <>
          <Button type="submit" form={form} look="go" disabled={!sure || isPending}>{isPending ? 'Deleting' : 'Delete everything'}</Button>
          <Button onClick={onClose} disabled={isPending}>Keep my account</Button>
        </>
      }
    >
      <p className="text-pretty">
        Your stories go with it, and so do their people and pictures, your books, your AI keys and your connected assistants. Nobody can bring them back.
      </p>
      <form id={form} onSubmit={(event) => void submit(event)} className="mt-5">
        <TextField label={`Type “${WORD}” to confirm`} value={typed} onChange={setTyped} readOnly={isPending} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      </form>
      {deletion.isError && <ErrorNote error={deletion.error} className="mt-4 bg-transparent! p-0!" />}
    </Dialog>
  )
}
