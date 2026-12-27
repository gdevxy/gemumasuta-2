import type { AreaKind } from '@/api/contract'
import { classes, Icon } from '@/ui'

const GLYPHS: Record<AreaKind['shape'], string> = {
  CIRCLE: 'M12 4a8 8 0 1 0 .01 0', SQUARE: 'M5 5h14v14H5z', CONE: 'M4 12L19 4.5v15z', LINE: 'M3 9.5h18v5H3z', AROUND: 'M4 4h16v16H4zM12 10a2 2 0 1 0 .01 0',
}

const Glyph = ({ shape }: { shape: AreaKind['shape'] }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" fillOpacity=".22" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" className="shrink-0">
    <path d={GLYPHS[shape]} />
  </svg>
)

interface Props { kinds: AreaKind[]; current: AreaKind['shape'] | null; onAim: (kind: AreaKind) => void; undo: string | null; busy: boolean; onUndo: () => void }

/** What the game master reaches for again and again, right above the map. */
export const MapTools = ({ kinds, current, onAim, undo, busy, onUndo }: Props) => (
  <div role="toolbar" aria-label="Map" className="flex items-center gap-1 border-b border-line bg-sheet px-1.5 py-1">
    {kinds.map((kind) => (
      <button key={kind.name} type="button" title={kind.name} aria-label={kind.name} aria-pressed={current === kind.shape} onClick={() => onAim(kind)}
        className={classes('inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-2.5 font-semibold transition-colors', current === kind.shape ? 'bg-ink text-ground' : 'text-mute hover:bg-soft hover:text-ink')}>
        <Glyph shape={kind.shape} /><span className="max-xl:hidden">{kind.name}</span>
      </button>
    ))}
    <button type="button" onClick={onUndo} disabled={undo === null || busy} title="Undo (Ctrl or Cmd + Z)"
      className={classes('ml-auto inline-flex min-h-11 min-w-0 items-center gap-2 rounded-control px-2.5 font-bold transition-colors enabled:hover:bg-soft disabled:cursor-not-allowed', undo === null && 'opacity-40')}>
      <Icon name="undo" /><span className="truncate">Undo{undo && <span className="font-medium text-mute max-sm:sr-only">: {undo}</span>}</span>
    </button>
  </div>
)
