import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readLink } from './links'

const policy = /Content-Security-Policy: (.*)/.exec(readFileSync('public/_headers', 'utf8'))?.[1] ?? ''
const frames = /frame-src ([^;]*)/.exec(policy)?.[1]?.split(' ')

it('lets in the players of music and no other page', () => {
  const players = ['https://youtu.be/dQw4w9WgXcQ', 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'].map((link) => new URL(readLink(link)?.player?.address ?? '').origin)
  expect(frames).toEqual(["'self'", ...players])
})

it('still lets nobody else show this site inside theirs', () => {
  expect(policy).toContain("frame-ancestors 'none'")
})
