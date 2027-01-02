import type { Cut, Size } from './preparePicture'

export interface Order { picture: ImageBitmap; cut: Cut; size: Size }

const QUALITY = 0.86

const encode = async ({ picture, cut: { x, y, w, h }, size: { width, height } }: Order) => {
  const canvas = new OffscreenCanvas(width, height)
  canvas.getContext('2d')?.drawImage(picture, x, y, w, h, 0, 0, width, height)
  picture.close()
  return canvas.convertToBlob({ type: 'image/jpeg', quality: QUALITY })
}

self.onmessage = async ({ data }: MessageEvent<Order>) => {
  self.postMessage(await encode(data).catch(() => null))
}
