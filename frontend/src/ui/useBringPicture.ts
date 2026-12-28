import { useState } from 'react'
import { explain } from '@/api/client'
import { preparePicture } from './preparePicture'
import { useToast } from './Toast'

interface Wishes {
  /** What it is cut to. Without any, it stays whole. */
  proportions?: { width: number; height: number }
  onPicture: (picture: Blob) => Promise<unknown>
  /** Told from the moment a file is chosen until it is kept or refused. */
  onBusy?: (busy: boolean) => void
}

/** Makes a file ready and hands it on, and tells the GM when it is no picture or was refused. */
export function useBringPicture({ proportions, onPicture, onBusy }: Wishes) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const work = (running: boolean) => {
    setBusy(running)
    onBusy?.(running)
  }
  const bring = async (file: File | undefined) => {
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
  return { busy, bring }
}
