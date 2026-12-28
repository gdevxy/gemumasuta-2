import { type Brand, BrandMark } from './BrandMark'
import { Icon } from './Icon'

/** Who it is, with a sign at the corner once it is connected. Until then the mark is pale, unless it invites to connect. */
export const Tile = ({ brand, connected, inviting = false }: { brand: Brand | undefined; connected: boolean; inviting?: boolean }) => (
  <span aria-hidden="true" className="relative grid size-11 shrink-0 sm:size-12 place-items-center rounded-[min(var(--round-panel),14px)] bg-field inset-ring inset-ring-line">
    {brand ? <BrandMark of={brand} className={connected || inviting ? 'size-6.5' : 'size-6.5 opacity-55 grayscale'} /> : <span className="text-mute"><Icon name="plug" size={26} /></span>}
    {connected && (
      <span className="absolute -right-1.5 -bottom-1.5 grid size-5.5 place-items-center rounded-full bg-known text-sheet ring-3 ring-sheet [&_svg]:stroke-3">
        <Icon name="check" size={14} />
      </span>
    )}
  </span>
)
