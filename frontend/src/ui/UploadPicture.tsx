import { classes } from './classes'
import { Icon } from './Icon'
import { PictureInput } from './PictureInput'
import { useBringPicture } from './useBringPicture'

/** Brings in a picture from this device. It is cut only when proportions are given. */
export function UploadPicture({ label, disabled = false, ...wishes }: { label: string; disabled?: boolean } & Parameters<typeof useBringPicture>[0]) {
  const { busy, bring } = useBringPicture(wishes)
  const idle = !busy && !disabled
  return (
    <label className={classes(
      'relative inline-flex min-h-[46px] items-center justify-center gap-2 rounded-control bg-soft px-5 py-2.5 text-center leading-tight font-bold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)',
      idle ? 'cursor-pointer hover:bg-soft-strong' : 'cursor-not-allowed opacity-55',
    )}>
      <PictureInput idle={idle} onFile={(file) => void bring(file)} />
      <Icon name="upload" />
      <span aria-live="polite">{busy ? 'Bringing it in' : label}</span>
    </label>
  )
}
