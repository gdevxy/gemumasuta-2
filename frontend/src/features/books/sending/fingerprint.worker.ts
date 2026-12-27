import { digestOf } from './digest'

export type Answer = { read: number } | { sha256: string } | { unreadable: true }

const answer = (message: Answer) => self.postMessage(message)

self.onmessage = ({ data }: MessageEvent<Blob>) => {
  digestOf(data, (read) => answer({ read })).then((sha256) => answer({ sha256 }), () => answer({ unreadable: true }))
}
