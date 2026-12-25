import { ApiError, hasStatus, UNREACHABLE } from '@/api/client'

export type SaveStatus = 'saved' | 'waiting' | 'saving' | 'failed' | 'conflict'

export interface SaverOptions<T> {
  /** What is being saved, in the GM's words. */
  name: string
  save: (value: T) => Promise<T>
  /** Reads the newest version from the server. */
  load: () => Promise<T>
  onSaved?: (saved: T) => void
}

export interface SaverState<T> { value: T; status: SaveStatus; error: unknown }

const QUIET_TIME = 700
const FIRST_RETRY = 3_000
const LONGEST_RETRY = 30_000

type Versioned = { version?: number }
const versionOf = (value: object) => (value as Versioned).version ?? 0
const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other)

function changes<T extends object>(from: T, to: T): Partial<T> {
  const names = Object.keys(to) as (keyof T)[]
  return Object.fromEntries(
    names.filter((name) => name !== 'version' && !same(from[name], to[name])).map((name) => [name, to[name]]),
  ) as Partial<T>
}
const isEmpty = (value: object) => Object.keys(value).length === 0
const isTemporary = (error: unknown) => error instanceof ApiError && (error.status === UNREACHABLE || error.status >= 500)

/**
 * Keeps one resource saved while it is being edited: waits for a pause in typing, sends one request at a time,
 * and never drops what was typed, whatever the server answers.
 */
export class Saver<T extends object> {
  private options: SaverOptions<T>
  /** The last answer of the server. */
  private server: T
  /** What is stored, in the words that were typed. */
  private stored: T
  private newest: T | null = null
  private state: SaverState<T>
  private timer: ReturnType<typeof setTimeout> | undefined
  private running: Promise<void> | null = null
  private sent: T | null = null
  private retryAfter = FIRST_RETRY
  private readonly listeners = new Set<() => void>()

  constructor(server: T, options: SaverOptions<T>) {
    this.options = options
    this.server = server
    this.stored = server
    this.state = { value: server, status: 'saved', error: null }
  }

  get name() {
    return this.options.name
  }

  readonly getState = () => this.state

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  configure(options: SaverOptions<T>) {
    this.options = options
  }

  readonly change = (update: Partial<T> | ((value: T) => Partial<T>)) => {
    const { value, status } = this.state
    const next = { ...value, ...(typeof update === 'function' ? update(value) : update) }
    if (status === 'conflict') return this.publish({ value: next })
    this.publish({ value: next, status: this.running ? 'saving' : 'waiting', error: null })
    this.schedule(QUIET_TIME)
  }

  /** Takes over what another request brought, unless something is still being saved here. */
  adopt(server: T) {
    if (this.state.status !== 'saved' || versionOf(server) < versionOf(this.server)) return
    const news = changes(this.server, server)
    if (isEmpty(news) && versionOf(server) === versionOf(this.server)) return
    this.server = server
    this.stored = { ...this.stored, ...news, ...onlyVersion(server) }
    this.publish({ value: this.stored })
  }

  /** Saves now, and resolves once nothing is left to save or saving is not possible. */
  readonly flush = async (): Promise<void> => {
    do await this.saveOnce()
    while (this.state.status === 'waiting')
  }

  /** True when closing the page now would lose nothing. */
  isSafeToLeave() {
    const { status, value } = this.state
    return status === 'saved' || status === 'waiting' || (status === 'saving' && this.sent === value)
  }

  /** Gives up on what could not be saved. */
  readonly discard = () => {
    clearTimeout(this.timer)
    this.publish({ value: this.stored, status: 'saved', error: null })
  }

  /** Settles a conflict by putting the edited parts into the newest version. */
  readonly keepMine = () => {
    if (!this.newest) return
    const mine = changes(this.stored, this.state.value)
    this.rebase(this.newest, mine)
    void this.flush()
  }

  /** Settles a conflict by taking the newest version, and answers how to get the edited parts back. */
  readonly takeNewest = (): (() => void) => {
    const mine = changes(this.stored, this.state.value)
    if (this.newest) {
      this.rebase(this.newest, {})
      this.options.onSaved?.(this.server)
    }
    return () => this.change(mine)
  }

  private async saveOnce(): Promise<void> {
    clearTimeout(this.timer)
    if (this.running) await this.running
    if (this.state.status !== 'waiting' && this.state.status !== 'failed') return
    this.running = this.send()
    try {
      await this.running
    } finally {
      this.running = null
    }
  }

  private async send(): Promise<void> {
    const sent = this.state.value
    this.sent = sent
    if (isEmpty(changes(this.stored, sent))) return this.publish({ status: 'saved', error: null })
    this.publish({ status: 'saving', error: null })
    try {
      const saved = await this.options.save(sent)
      const typedMeanwhile = changes(sent, this.state.value)
      this.server = saved
      this.stored = { ...sent, ...onlyVersion(saved) }
      this.retryAfter = FIRST_RETRY
      this.options.onSaved?.(saved)
      this.publish({
        value: { ...this.stored, ...typedMeanwhile },
        status: isEmpty(typedMeanwhile) ? 'saved' : 'waiting',
      })
    } catch (error) {
      if (hasStatus(error, 409)) await this.meetNewest()
      else this.fail(error)
    }
  }

  private async meetNewest() {
    try {
      this.newest = await this.options.load()
    } catch (error) {
      return this.fail(error)
    }
    const mine = changes(this.stored, this.state.value)
    const theirs = changes(this.stored, this.newest)
    const overlapping = Object.keys(mine).some((name) => name in theirs && !same(mine[name as keyof T], theirs[name as keyof T]))
    if (overlapping) this.publish({ status: 'conflict' })
    else {
      this.rebase(this.newest, mine)
      this.schedule(0)
    }
  }

  private rebase(newest: T, mine: Partial<T>) {
    this.newest = null
    this.server = newest
    this.stored = newest
    this.publish({ value: { ...newest, ...mine }, status: isEmpty(changes(newest, { ...newest, ...mine })) ? 'saved' : 'waiting', error: null })
  }

  private fail(error: unknown) {
    this.publish({ status: 'failed', error })
    if (!isTemporary(error)) return
    this.schedule(this.retryAfter)
    this.retryAfter = Math.min(this.retryAfter * 2, LONGEST_RETRY)
  }

  private schedule(delay: number) {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.saveOnce(), delay)
  }

  private publish(patch: Partial<SaverState<T>>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }
}

const onlyVersion = <T extends object>(value: T): Partial<T> =>
  'version' in value ? ({ version: value.version } as unknown as Partial<T>) : {}
