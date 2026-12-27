import { useState } from 'react'
import { explain } from '@/api/client'
import { classes } from './classes'
import { Icon } from './Icon'
import { preparePicture } from './preparePicture'
import { useToast } from './Toast'

/** Brings in a picture from this device. It is cut only when proportions are given. */
export function UploadPicture({ label, proportions, disabled = false, onPicture, onBusy }: {
  label: string
  proportions?: { width: number; height: number }
  disabled?: boolean
  onPicture: (picture: Blob) => Promise<unknown>
  /** Told from the moment a file is chosen until it is kept or refused. */
  onBusy?: (busy: boolean) => void
}) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const work = (running: boolean) => {
    setBusy(running)
    onBusy?.(running)
  }
  const idle = !busy && !disabled

  const choose = async (file: File | undefined) => {
    if (!file) return
    work(true)
    try {
      const picture = await preparePicture(file, proportions).catch(() => null)
      if (picture) await onPicture(picture)
      else toast("This picture can't be opened. Try a JPEG or a PNG.")
    } catch (error) {
      toast(explain(error))
    } finally {
      work(false)
    }
  }

  return (
    <label className={classes(
      'relative inline-flex min-h-[46px] items-center justify-center gap-2 rounded-control bg-soft px-5 py-2.5 text-center leading-tight font-bold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)',
      idle ? 'cursor-pointer hover:bg-soft-strong' : 'cursor-not-allowed opacity-55',
    )}>
      <input type="file" accept="image/*" className="sr-only" aria-disabled={!idle}
        onClick={(event) => { if (!idle) event.preventDefault() }}
        onChange={({ target }) => { void choose(target.files?.[0]); target.value = '' }} />
      <Icon name="upload" />
      <span aria-live="polite">{busy ? 'Bringing it in' : label}</span>
    </label>
  )
}
