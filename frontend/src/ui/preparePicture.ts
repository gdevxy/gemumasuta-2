const LONGEST_SIDE = 2400
const QUALITY = 0.86

interface Size { width: number; height: number }
export interface Cut { x: number; y: number; w: number; h: number }

/** The largest part from the middle of a picture that has these proportions, or all of it without any. */
export const cutFor = (picture: Size, proportions: Size = picture): Cut => {
  const wanted = proportions.width / proportions.height
  const w = Math.min(picture.width, picture.height * wanted)
  const h = w / wanted
  return { x: (picture.width - w) / 2, y: (picture.height - h) / 2, w, h }
}

export const sizeFor = ({ w, h }: Pick<Cut, 'w' | 'h'>): Size => {
  const scale = Math.min(1, LONGEST_SIDE / Math.max(w, h))
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) }
}

/** Makes any picture the browser can open small enough to send. It is cut only when proportions are given. */
export async function preparePicture(file: File, proportions?: Size): Promise<Blob> {
  const picture = await createImageBitmap(file)
  const { x, y, w, h } = cutFor(picture, proportions)
  const canvas = Object.assign(document.createElement('canvas'), sizeFor({ w, h }))
  canvas.getContext('2d')?.drawImage(picture, x, y, w, h, 0, 0, canvas.width, canvas.height)
  picture.close()
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', QUALITY))
}
