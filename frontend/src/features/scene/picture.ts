import type { BattleMap } from '@/api/contract'

const LONGEST_SIDE = 2400
const QUALITY = 0.86

export interface Cut { x: number; y: number; w: number; h: number }

/** The largest part from the middle of a picture that has the proportions of the map. */
export const cutFor = (picture: { width: number; height: number }, map: Pick<BattleMap, 'width' | 'height'>): Cut => {
  const wanted = map.width / map.height
  const w = Math.min(picture.width, picture.height * wanted)
  const h = w / wanted
  return { x: (picture.width - w) / 2, y: (picture.height - h) / 2, w, h }
}

/** Makes any picture the browser can open small enough to send, with the proportions of the map. */
export async function preparePicture(file: File, map: Pick<BattleMap, 'width' | 'height'>): Promise<Blob> {
  const picture = await createImageBitmap(file)
  const { x, y, w, h } = cutFor(picture, map)
  const scale = Math.min(1, LONGEST_SIDE / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  canvas.getContext('2d')?.drawImage(picture, x, y, w, h, 0, 0, canvas.width, canvas.height)
  picture.close()
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', QUALITY))
}
