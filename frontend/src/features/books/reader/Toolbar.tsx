import { type FormEvent, useState } from 'react'
import { classes, Icon, IconButton, type IconName, useToast } from '@/ui'
import { LARGEST, nextZoom, SMALLEST } from './layout'
import type { Numbering } from './numbering'

export type Panel = 'contents' | 'search'

const PANELS: { panel: Panel; icon: IconName; name: string }[] = [
  { panel: 'contents', icon: 'list', name: 'Contents' },
  { panel: 'search', icon: 'look', name: 'Search in this book' },
]

interface Props {
  page: number
  pages: number
  numbering: Numbering
  panel: Panel | null
  onPanel: (panel: Panel | null) => void
  onPage: (page: number) => void
  onTurn: (direction: 1 | -1) => void
  zoom: number
  onZoom: (zoom: number) => void
  /** null where there is no room for two. */
  two: boolean | null
  onTwo: (two: boolean) => void
}

/** Always at the bottom, where a thumb is. */
export const Toolbar = ({ page, pages, numbering, panel, onPanel, onPage, onTurn, zoom, onZoom, two, onTwo }: Props) => (
  <div role="toolbar" aria-label="Reading" className="flex shrink-0 items-center justify-between gap-1 border-t border-line bg-sheet px-1.5 py-1 pb-[max(4px,env(safe-area-inset-bottom))] sm:px-2.5">
    <div className="flex">
      {PANELS.map(({ panel: one, icon, name }) => (
        <IconButton key={one} icon={icon} label={name} data-panel={one} aria-expanded={panel === one} onClick={() => onPanel(panel === one ? null : one)} className={classes(panel === one && 'bg-ink! text-ground!')} />
      ))}
    </div>
    <div className="flex items-center">
      <IconButton icon="back" label="Previous page" disabled={page <= 1} onClick={() => onTurn(-1)} />
      <PageField key={page} page={page} pages={pages} numbering={numbering} onPage={onPage} />
      <IconButton icon="forward" label="Next page" disabled={page >= pages} onClick={() => onTurn(1)} />
    </div>
    <div className="flex items-center">
      {two !== null && (
        <button type="button" aria-pressed={two} aria-label="Two pages side by side" title="Two pages side by side" onClick={() => onTwo(!two)}
          className={classes('mr-1.5 grid size-11 place-items-center rounded-control transition-colors', two ? 'bg-ink text-ground' : 'text-mute hover:bg-soft hover:text-ink')}>
          <Icon name="pages" />
        </button>
      )}
      <IconButton icon="minus" label="Smaller" disabled={zoom <= SMALLEST} onClick={() => onZoom(nextZoom(zoom, -1))} />
      {two !== null && (
        <button type="button" onClick={() => onZoom(1)} title="Fit the page" aria-label={`${Math.round(zoom * 100)} percent, back to the usual size`} className="min-h-11 min-w-14 rounded-control text-[15px] font-semibold text-mute tabular-nums hover:bg-soft hover:text-ink">
          {Math.round(zoom * 100)}%
        </button>
      )}
      <IconButton icon="add" label="Larger" disabled={zoom >= LARGEST} onClick={() => onZoom(nextZoom(zoom, 1))} />
    </div>
  </div>
)

function PageField({ page, pages, numbering, onPage }: Pick<Props, 'page' | 'pages' | 'numbering' | 'onPage'>) {
  const toast = useToast()
  const printed = numbering.printedOn(page)
  const shown = printed ?? (numbering.isNumbered ? '' : String(page))
  const last = numbering.printedOn(pages) ?? String(pages)
  const [typed, setTyped] = useState<string | null>(null)
  const go = (event: FormEvent) => {
    event.preventDefault()
    setTyped(null)
    if (!typed?.trim()) return
    const wanted = numbering.pageOf(typed)
    if (wanted === null) toast(`This book has no page ${typed}`)
    else onPage(wanted)
  }
  return (
    <form onSubmit={go} className="flex items-center gap-1.5 text-[15px] text-mute tabular-nums">
      <input aria-label={shown ? `Page, of ${last}` : `A page without a number, of ${last}`} placeholder="-" inputMode="numeric" autoComplete="off" value={typed ?? shown} onChange={(event) => setTyped(event.target.value)}
        onFocus={(event) => event.target.select()} onBlur={() => setTyped(null)}
        className="h-11 w-13 rounded-control border border-line bg-field text-center text-[16px] font-bold text-ink focus:outline-3 focus:outline-offset-0" />
      <span aria-hidden="true" className="min-w-8 max-[380px]:hidden">/ {last}</span>
    </form>
  )
}
