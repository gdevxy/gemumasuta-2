import type { Piece, PieceKind } from '../../api/contract'

/** A plain piece, as maps had them before things had a look of their own. */
export const piece = (kind: PieceKind, x: number, y: number, w: number, h: number, more: Partial<Piece> = {}): Piece =>
  ({ kind, thing: null, x, y, w, h, state: null, note: '', variant: null, ...more })
