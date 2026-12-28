import { useState } from 'react'
import { explain } from '@/api/client'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { useToast } from './Toast'

/** Safari only lets a page copy right after a click, so the clipboard is given a text that is still on its way. */
const copy = (text: Promise<string>) =>
  navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((words) => new Blob([words], { type: 'text/plain' })) })])

export function CopyDescription({ disabled = false, describe }: { disabled?: boolean; describe: () => Promise<string> }) {
  const toast = useToast()
  const [toSelect, setToSelect] = useState<string | null>(null)
  const start = async () => {
    const text = describe()
    try {
      await copy(text)
      toast('Description copied')
    } catch {
      await text.then(setToSelect, (error: unknown) => toast(explain(error)))
    }
  }
  return (
    <>
      <Button icon="copy" disabled={disabled} onClick={() => void start()}>Copy the description</Button>
      <Dialog open={toSelect !== null} onClose={() => setToSelect(null)} title="Copying is not allowed here" actions={<Button onClick={() => setToSelect(null)}>Close</Button>}>
        <p>Select the description instead.</p>
        <p className="mt-3 rounded-panel bg-field p-4 whitespace-pre-line select-all">{toSelect}</p>
      </Dialog>
    </>
  )
}
