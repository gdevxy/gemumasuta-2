export class ApiError extends Error {
  readonly status: number
  /** Told by the server for whoever has to decide what to do next. */
  readonly reason: string | undefined

  constructor(status: number, message: string, reason?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.reason = reason
  }
}

export interface RequestOptions {
  signal?: AbortSignal
  /** Lets the request finish after the page is closed. */
  keepalive?: boolean
}

export const UNREACHABLE = 0

const EXPLANATIONS: Record<number, string> = {
  [UNREACHABLE]: "We can't reach the server. Check your connection and try again.",
  401: 'You are signed out. Sign in again to go on.',
  404: "This isn't here any more.",
  409: 'This was changed somewhere else in the meantime.',
  429: "You've used up today's writing help. It starts fresh tomorrow.",
  503: 'The writing help is not answering right now. Everything else still works.',
}
/** Answers whose `detail` is written for the GM. */
const EXPLAINED_BY_SERVER = [422, 429, 503]
const UNEXPECTED = 'Something went wrong on our side. Try again in a moment.'

export const unreachable = () => new ApiError(UNREACHABLE, EXPLANATIONS[UNREACHABLE] ?? UNEXPECTED)

const KEEPALIVE_LIMIT = 60_000

const sizeOf = (payload: string | Blob | undefined) => (payload instanceof Blob ? payload.size : payload?.length ?? 0)

export function csrfToken(): string | undefined {
  const cookie = document.cookie.split('; ').find((entry) => entry.startsWith('XSRF-TOKEN='))
  return cookie && decodeURIComponent(cookie.slice('XSRF-TOKEN='.length))
}

export async function toError(response: Response): Promise<ApiError> {
  const problem = (await response.json().catch(() => null)) as { detail?: unknown; reason?: unknown } | null
  const detail = EXPLAINED_BY_SERVER.includes(response.status) && typeof problem?.detail === 'string' ? problem.detail : undefined
  return new ApiError(response.status, detail ?? EXPLANATIONS[response.status] ?? UNEXPECTED, typeof problem?.reason === 'string' ? problem.reason : undefined)
}

async function request<T>(method: string, path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  const payload = body === undefined || body instanceof Blob ? body : JSON.stringify(body)
  if (payload !== undefined) headers.set('Content-Type', payload instanceof Blob ? payload.type : 'application/json')
  const token = method === 'GET' ? undefined : csrfToken()
  if (token) headers.set('X-XSRF-TOKEN', token)

  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: payload,
      signal: options.signal,
      keepalive: options.keepalive === true && sizeOf(payload) < KEEPALIVE_LIMIT,
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw unreachable()
  }
  if (!response.ok) throw await toError(response)
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body, options),
  put: <T>(path: string, body: unknown, options?: RequestOptions) => request<T>('PUT', path, body, options),
  delete: <T = undefined>(path: string, options?: RequestOptions) => request<T>('DELETE', path, undefined, options),
}

export const hasStatus = (error: unknown, status: number) => error instanceof ApiError && error.status === status

/** The frontend can be live before a backend that knows the address, and until then the list is empty. */
export function noneWhenUnknown(error: unknown): never[] {
  if (hasStatus(error, 404)) return []
  throw error
}

export const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError'

export const explain = (error: unknown) => (error instanceof ApiError ? error.message : UNEXPECTED)
