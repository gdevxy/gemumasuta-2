import { type SubmitEvent, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useDeleteAccount } from '@/api/identity'
import { Section } from '@/app/Section'
import { forgetWhatWasOnItsWay } from '@/features/books/sending/onTheirWay'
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

/** Nobody who uses this browser next should find what somebody else was working on. */
async function forgetInThisBrowser() {
  const books = forgetWhatWasOnItsWay()
  try {
    localStorage.clear()
    sessionStorage.clear()
  } catch {
    /* Where the browser keeps nothing, there is nothing to forget. */
  }
  await books
}

function Farewell({ onClose }: { onClose: () => void }) {
  const form = useId()
  const sent = useRef(false)
  const [typed, setTyped] = useState('')
  const deletion = useDeleteAccount()
  const navigate = useNavigate()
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
    /* At once, before the page notices that nobody is signed in and remembers the profile as the way back. */
    void navigate('/sign-in', { replace: true, flushSync: true, state: { signedOutBeforeDeleting: !deletedNow } })
    window.scrollTo(0, 0)
    if (!deletedNow) return
    toast('Your account is deleted, with everything in it')
    await forgetInThisBrowser()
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
