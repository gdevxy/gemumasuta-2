import { useEffect, useState } from 'react'
import type { BattleMap, Ground } from '@/api/contract'
import { useWorld } from '@/ui'
import { calm } from './air/weather'
import { type Model, pieceOf } from './models'
import { canPaint } from './painting'
import type { Era } from './stage/stage'

const WIDEST = 34
const AROUND = 1
const DOTS = 64
/** Width of a thumbnail compared with its height. */
const SHAPE = 1.5

interface Spot { model: Model; x: number; y: number }

/** Puts everything on one map, in rows, so that a whole shelf is painted at once. */
const arrange = (models: Model[]) => {
  const spots: Spot[] = []
  let [x, y, row, width] = [0, 0, 0, 0]
  for (const model of models) {
    const long = model.w + AROUND * 2
    if (x + long > WIDEST) [x, y, row] = [0, y + row, 0]
    spots.push({ model, x: x + AROUND, y: y + AROUND })
    x += long
    row = Math.max(row, model.h + AROUND * 2)
    width = Math.max(width, x)
  }
  return { spots, width, height: y + row }
}

const cut = (whole: ImageBitmap, { model, x, y }: Spot, dots: number) => {
  const high = Math.max(model.h, model.w / SHAPE) + 0.5
  const [w, h] = [high * SHAPE * dots, high * dots]
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width: 180, height: 120 })
  canvas.getContext('2d')?.drawImage(whole, (x + model.w / 2) * dots - w / 2, (y + model.h / 2 - 0.1) * dots - h / 2, w, h, 0, 0, 180, 120)
  return canvas.toDataURL('image/webp', 0.86)
}

const paintShelf = async (models: Model[], ground: Ground, era: Era, signal: AbortSignal) => {
  const { paint } = await import('./stage/stage')
  const { spots, width, height } = arrange(models)
  const map: BattleMap = { width, height, ground, rooms: [], pictureId: null, pieces: spots.map(({ model, x, y }, index) => pieceOf(model, { x, y, w: model.w, h: model.h }, index)) }
  const pictures = new Map<string, string>()
  await paint({ map, era, air: calm(map.pieces, 'works'), picture: null, detail: DOTS, signal, onPicture: ({ still, embers }) => {
    for (const spot of spots) pictures.set(spot.model.name, cut(still, spot, still.width / width))
    still.close()
    embers?.close()
  } })
  return pictures
}

/** What the things on a shelf look like, by name. Empty until they are painted, or where they are drawn. */
export const useShelfPictures = (models: Model[], ground: Ground): ReadonlyMap<string, string> => {
  const { maps } = useWorld()
  const [pictures, setPictures] = useState<ReadonlyMap<string, string>>(new Map())
  const names = models.map(({ name }) => name).join()
  useEffect(() => {
    if (maps === 'drawn' || !canPaint()) return
    const left = new AbortController()
    paintShelf(models, ground, maps, left.signal).then((painted) => { if (!left.signal.aborted) setPictures((before) => new Map([...before, ...painted])) }, () => undefined)
    return () => left.abort()
    // The names stand for the models, which are made anew each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names, ground, maps])
  return pictures
}
