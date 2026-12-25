import type { ReactNode } from 'react'
import { Icon } from './Icon'

export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="grid min-h-12 cursor-pointer grid-cols-[26px_minmax(0,1fr)] items-start gap-3 px-1.5 py-2.5 hover:bg-soft has-focus-visible:outline-3 has-focus-visible:outline-(--focus)">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-6 place-items-center rounded-[min(var(--round-panel),7px)] border-2 border-mute text-transparent peer-checked:border-known peer-checked:bg-known peer-checked:text-sheet"
      >
        <Icon name="check" size={18} />
      </span>
      <span className="min-w-0">{children}</span>
    </label>
  )
}
