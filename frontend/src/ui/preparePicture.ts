import type { Order } from './encode.worker'

const LONGEST_SIDE = 2400

export interface Size { width: number; height: number }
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

/** In a worker, because a browser leaves the encoding for later while the page is busy. */
const encode = (order: Order) => new Promise<Blob>((resolve, reject) => {
  const worker = new Worker(new URL('./encode.worker.ts', import.meta.url), { type: 'module' })
  const fail = () => reject(new Error('No picture'))
  worker.onmessage = ({ data }: MessageEvent<Blob | null>) => {
    worker.terminate()
    if (data) resolve(data)
    else fail()
  }
  worker.onerror = () => {
    worker.terminate()
    fail()
  }
  worker.postMessage(order, [order.picture])
})

/** Makes any picture the browser can open small enough to send. It is cut only when proportions are given. */
export async function preparePicture(file: File, proportions?: Size): Promise<Blob> {
  const picture = await createImageBitmap(file)
  const cut = cutFor(picture, proportions)
  return encode({ picture, cut, size: sizeFor(cut) })
}
