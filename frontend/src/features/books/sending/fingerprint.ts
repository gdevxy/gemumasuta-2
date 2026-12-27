import type { Answer } from './fingerprint.worker'

export class UnreadableFile extends Error {}

export type Fingerprint = (file: Blob, options: { signal: AbortSignal; onProgress: (read: number) => void }) => Promise<string>

export const fingerprintOf: Fingerprint = (file, { signal, onProgress }) => new Promise((resolve, reject) => {
  const worker = new Worker(new URL('./fingerprint.worker.ts', import.meta.url), { type: 'module' })
  const stop = () => settle(() => reject(new DOMException('Aborted', 'AbortError')))
  const settle = (how: () => void) => {
    signal.removeEventListener('abort', stop)
    worker.terminate()
    how()
  }
  worker.onmessage = ({ data }: MessageEvent<Answer>) => {
    if ('read' in data) onProgress(data.read)
    else settle(() => ('sha256' in data ? resolve(data.sha256) : reject(new UnreadableFile())))
  }
  worker.onerror = () => settle(() => reject(new UnreadableFile()))
  if (signal.aborted) return stop()
  signal.addEventListener('abort', stop)
  worker.postMessage(file)
})
