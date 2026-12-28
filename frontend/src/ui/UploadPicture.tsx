import { classes } from './classes'
import { Icon } from './Icon'
import { PictureInput } from './PictureInput'
import { useBringPicture } from './useBringPicture'

/** Brings in a picture from this device. It is cut only when proportions are given. */
export function UploadPicture({ label, over = false, disabled = false, ...wishes }: {
  label: string
  /** Lies over the round picture it brings, which can be pressed anywhere. */
  over?: boolean
  disabled?: boolean
} & Parameters<typeof useBringPicture>[0]) {
  const { busy, bring } = useBringPicture(wishes)
  const idle = !busy && !disabled
  const input = <PictureInput idle={idle} onFile={(file) => void bring(file)} />
  const words = busy ? 'Bringing it in' : label

  if (over) {
    return (
      <label title={label} className={classes('group/bring absolute inset-0 grid place-items-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-offset-6 has-focus-visible:outline-(--focus)', idle ? 'cursor-pointer' : 'cursor-not-allowed')}>
        {input}
        <span aria-live="polite" className={busy ? 'rounded-control bg-sheet px-2.5 py-1 text-center text-[15px] leading-tight font-bold' : 'sr-only'}>{words}</span>
        {!busy && (
          <span className="absolute -right-1 -bottom-1 grid size-10 place-items-center rounded-full border-3 border-sheet bg-ink text-ground transition-transform group-hover/bring:scale-110">
            <Icon name="upload" size={18} />
          </span>
        )}
      </label>
    )
  }
  return (
    <label className={classes(
      'relative inline-flex min-h-[46px] items-center justify-center gap-2 rounded-control bg-soft px-5 py-2.5 text-center leading-tight font-bold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)',
      idle ? 'cursor-pointer hover:bg-soft-strong' : 'cursor-not-allowed opacity-55',
    )}>
      {input}
      <Icon name="upload" />
      <span aria-live="polite">{words}</span>
    </label>
  )
}
