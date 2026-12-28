import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useEffect, useSyncExternalStore } from 'react'
import type { Book, Me, Shelf } from '@/api/contract'
import { useMe } from '@/api/identity'
import { keys } from '@/api/keys'
import { dropUpload, finishUpload, listUploads, openUpload, sendPiece } from '@/api/uploads'
import { fingerprintOf } from './fingerprint'
import { browserStore, forgetAllFiles, keepsNothing } from './kept'
import { setOnTheirWay } from './onTheirWay'
import { type Claim, Sending } from './Sending'

export type { Parcel, Stage } from './Sending'

const claim: Claim = (key, wait) => new Promise((resolve) => {
  const nobodyElse = () => resolve(() => undefined)
  if (!navigator.locks) return nobodyElse()
  navigator.locks.request(`book ${key}`, wait ? {} : { ifAvailable: true }, (lock) => {
    if (!lock) return resolve(null)
    return new Promise<void>((letGo) => resolve(letGo))
  }).catch(nobodyElse)
})

let current: { account: string | null; sending: Sending; stop: () => void } | null = null
const arrivals = new Set<(title: string) => void>()

const putOnShelf = (client: QueryClient, title: string, book: Book | null) => {
  if (book) client.setQueryData<Shelf | null>(keys.shelf, (shelf) => shelf && { ...shelf, books: [...shelf.books.filter(({ id }) => id !== book.id), book] })
  void client.invalidateQueries({ queryKey: keys.shelf })
  arrivals.forEach((tell) => tell(title))
}

/** Null when nobody is signed in, and empty for an account without an address. */
const accountOf = (me: Me | null | undefined) => (me ? me.email ?? '' : null)

function stopCurrent() {
  const last = current
  current = null
  last?.stop()
}

function sendingOf(client: QueryClient, account: string | null): Sending {
  if (current?.account === account) return current.sending
  stopCurrent()
  const changingRoom = <T,>(asked: Promise<T>) => asked.finally(() => void client.invalidateQueries({ queryKey: keys.shelf }))
  const sending = new Sending({
    owner: account, claim, store: account ? browserStore : keepsNothing, fingerprint: fingerprintOf,
    backend: {
      list: listUploads, piece: sendPiece,
      open: (book, options) => changingRoom(openUpload(book, options)),
      finish: (id, options) => changingRoom(finishUpload(id, options)),
      drop: (id, options) => changingRoom(dropUpload(id, options)),
    },
    onArrived: (title, book) => putOnShelf(client, title, book),
  })
  sending.subscribe(() => {
    if (current?.sending === sending) setOnTheirWay(sending.getState().some(({ stage }) => stage !== 'file'))
  })
  window.addEventListener('online', sending.online)
  const unwatch = client.getQueryCache().subscribe(() => {
    if (current?.sending === sending && accountOf(client.getQueryData<Me | null>(keys.me)) !== account) stopCurrent()
  })
  const stop = () => {
    unwatch()
    window.removeEventListener('online', sending.online)
    sending.close()
  }
  current = { account, sending, stop }
  return sending
}

export async function stopSending() {
  stopCurrent()
  await forgetAllFiles()
}

/** The books that are on their way to the shelf. There is one of it, whatever page is open. */
export function useSending() {
  const sending = sendingOf(useQueryClient(), accountOf(useMe().data))
  useEffect(() => void sending.begin(), [sending])
  return { sending, parcels: useSyncExternalStore(sending.subscribe, sending.getState) }
}

export function useArrivals(tell: (title: string) => void) {
  useEffect(() => {
    arrivals.add(tell)
    return () => {
      arrivals.delete(tell)
    }
  }, [tell])
}
