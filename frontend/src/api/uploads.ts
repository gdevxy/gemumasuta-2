import { api, csrfToken, noneWhenUnknown, type RequestOptions, toError, UNREACHABLE, unreachable } from './client'
import type { Book, Id, NewBook, Upload } from './contract'

interface Sending { signal?: AbortSignal; onProgress?: (sent: number) => void }

const stopped = () => new DOMException('Aborted', 'AbortError')

/** Not fetch, because only this way the browser tells how much has left already. */
const send = (path: string, piece: ArrayBuffer, { signal, onProgress }: Sending) => new Promise<Upload>((resolve, reject) => {
  if (signal?.aborted) return reject(stopped())
  const request = new XMLHttpRequest()
  const stop = () => request.abort()
  request.open('PUT', `/api${path}`)
  request.setRequestHeader('Accept', 'application/json')
  request.setRequestHeader('Content-Type', 'application/octet-stream')
  const token = csrfToken()
  if (token) request.setRequestHeader('X-XSRF-TOKEN', token)
  request.upload.onprogress = ({ loaded }) => onProgress?.(loaded)
  request.onloadend = () => {
    signal?.removeEventListener('abort', stop)
    if (signal?.aborted) return reject(stopped())
    if (request.status === UNREACHABLE) return reject(unreachable())
    const answer = new Response(request.responseText, { status: request.status })
    if (answer.ok) resolve(JSON.parse(request.responseText) as Upload)
    else void toError(answer).then(reject)
  }
  signal?.addEventListener('abort', stop)
  request.send(piece)
})

export const listUploads = (options?: RequestOptions) => api.get<Upload[]>('/books/uploads', options).catch(noneWhenUnknown)
export const openUpload = (book: NewBook, options?: RequestOptions) => api.post<Upload>('/books/uploads', book, options)
export const sendPiece = (uploadId: Id, number: number, piece: ArrayBuffer, options: { signal?: AbortSignal; onProgress?: (sent: number) => void }) =>
  send(`/books/uploads/${uploadId}/pieces/${number}`, piece, options)
export const finishUpload = (uploadId: Id, options?: RequestOptions) => api.post<Book>(`/books/uploads/${uploadId}/finish`, undefined, options)
export const dropUpload = (uploadId: Id, options?: RequestOptions) => api.delete(`/books/uploads/${uploadId}`, options)
