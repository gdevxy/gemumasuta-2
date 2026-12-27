export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'
export type Params = Record<string, string>
export type Handler = (params: Params, body: never, headers: Record<string, string>) => unknown
export type Route = [Method, string, Handler]

export class Refusal extends Error {
  readonly status: number
  readonly reason: string | undefined

  constructor(status: number, detail?: string, reason?: string) {
    super(detail)
    this.status = status
    this.reason = reason
  }
}

/** For answers that are not JSON. */
export class Raw {
  readonly contentType: string
  readonly body: string
  readonly bytes: Uint8Array<ArrayBuffer> | undefined
  readonly status: number
  readonly headers: Record<string, string>

  constructor(contentType: string, body: string | Uint8Array<ArrayBuffer>, status = 200, headers: Record<string, string> = {}) {
    this.contentType = contentType
    this.body = typeof body === 'string' ? body : ''
    this.bytes = typeof body === 'string' ? undefined : body
    this.status = status
    this.headers = headers
  }
}
