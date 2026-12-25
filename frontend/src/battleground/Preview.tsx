import type { Piece } from '@/api/contract'
import { type Model, pieceOf } from './models'
import { Terrain } from './Terrain'

/** One thing by itself, on a floor just large enough for it. */
export const Preview = ({ model, className }: { model: Model; className?: string }) => {
  const piece: Piece = pieceOf(model, { x: 0, y: 0, w: model.w, h: model.h }, 1)
  return <span className={`map-frame map-preview ${className ?? ''}`} aria-hidden="true">
    <Terrain map={{ width: model.w, height: model.h, ground: 'CONCRETE', pieces: [piece], rooms: [], pictureId: null }} />
  </span>
}
