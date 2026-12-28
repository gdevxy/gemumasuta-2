import { describe, expect, it } from 'vitest'
import { nameOf, readLink, searchAt, untitled } from './links'

const VIDEO = 'dQw4w9WgXcQ'
const LIST = 'PLC77007E23FF423C6'
const SPOTIFY = '4uLU6hMCjMI75M1A2tKUQC'
const single = `https://www.youtube-nocookie.com/embed/${VIDEO}?autoplay=1&loop=1&playsinline=1&playlist=${VIDEO}`
const listed = `https://www.youtube-nocookie.com/embed/videoseries?autoplay=1&loop=1&playsinline=1&list=${LIST}`

const playerOf = (link: string) => readLink(link)?.player ?? null

describe('a link to YouTube', () => {
  it.each([
    `https://www.youtube.com/watch?v=${VIDEO}`,
    `https://www.youtube.com/watch?app=desktop&v=${VIDEO}&t=42s&si=abc`,
    `https://m.youtube.com/watch?v=${VIDEO}`,
    `https://music.youtube.com/watch?v=${VIDEO}&si=x`,
    `https://youtu.be/${VIDEO}?si=tracking`,
    `https://www.youtube.com/live/${VIDEO}?feature=shared`,
    `https://youtube.com/shorts/${VIDEO}`,
    `https://www.youtube.com/embed/${VIDEO}`,
    `https://www.youtube-nocookie.com/embed/${VIDEO}`,
    `  youtu.be/${VIDEO}  `,
    `www.youtube.com/watch?v=${VIDEO}`,
  ])('plays the video again and again: %s', (link) => {
    expect(playerOf(link)).toEqual({ by: 'YouTube', kind: 'video', address: single })
  })

  it.each([`https://www.youtube.com/playlist?list=${LIST}`, `https://music.youtube.com/playlist?list=${LIST}&si=x`])('plays a playlist: %s', (link) => {
    expect(playerOf(link)).toEqual({ by: 'YouTube', kind: 'playlist', address: listed })
  })

  it('starts a playlist with the video that was open', () => {
    expect(playerOf(`https://www.youtube.com/watch?v=${VIDEO}&list=${LIST}&index=3`)).toEqual({
      by: 'YouTube', kind: 'playlist', address: `https://www.youtube-nocookie.com/embed/${VIDEO}?autoplay=1&loop=1&playsinline=1&list=${LIST}`,
    })
  })

  it.each([
    'https://www.youtube.com/', 'https://www.youtube.com/@somebody', `https://www.youtube.com/watch?v=${VIDEO}x`, 'https://www.youtube.com/watch?v="><script>',
    'https://youtu.be/', 'https://www.youtube.com/playlist?list=a/../b', 'https://www.youtube.com/results?search_query=rain',
  ])('without a video only opens: %s', (link) => {
    expect(readLink(link)).toMatchObject({ player: null })
  })
})

describe('a link to Spotify', () => {
  it.each(['track', 'album', 'playlist', 'episode', 'show', 'artist'] as const)('plays the %s', (kind) => {
    expect(playerOf(`https://open.spotify.com/${kind}/${SPOTIFY}?si=tracking`)).toEqual({ by: 'Spotify', kind, address: `https://open.spotify.com/embed/${kind}/${SPOTIFY}` })
  })

  it.each(['intl-de/', 'intl-pt/', 'embed/'])('is understood with %s in front', (before) => {
    expect(playerOf(`https://open.spotify.com/${before}track/${SPOTIFY}`)?.address).toBe(`https://open.spotify.com/embed/track/${SPOTIFY}`)
  })

  it.each(['user/somebody', `track/${SPOTIFY}x`, 'track/..%2F..', 'search/rain', ''])('that is no music only opens: %s', (path) => {
    expect(readLink(`https://open.spotify.com/${path}`)).toMatchObject({ player: null })
  })
})

describe('any other link', () => {
  it('opens where it leads', () => {
    expect(readLink('https://somebody.bandcamp.com/album/rain-on-tin')).toEqual({ address: 'https://somebody.bandcamp.com/album/rain-on-tin', host: 'somebody.bandcamp.com', player: null })
  })

  it.each([
    `https://youtube.com.evil.example/watch?v=${VIDEO}`, `https://notyoutube.com/watch?v=${VIDEO}`, `https://evil.example/youtube.com/watch?v=${VIDEO}`,
    `https://open.spotify.com.evil.example/track/${SPOTIFY}`,
  ])('is never mistaken for a player: %s', (link) => {
    expect(readLink(link)).toMatchObject({ player: null })
  })

  it.each([
    '', '   ', 'rain', 'some words', 'http://www.youtube.com/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)', 'data:text/html,x', 'https://ann:secret@example.org/', 'https://localhost/x',
    `https://example.org/${'x'.repeat(1000)}`,
  ])('has to be a page anybody can open: %s', (text) => {
    expect(readLink(text)).toBeNull()
  })

  it.each(['https://my_band.bandcamp.com/track/rain', 'https://example.org/listen?ids=1|2', 'https://example.org/100%'])('is taken as unusual as it is, and TrackTest takes it too: %s', (link) => {
    expect(readLink(link)).toMatchObject({ address: link, player: null })
  })

  it('is missing when there is none', () => {
    expect(readLink(null)).toBeNull()
    expect(readLink(undefined)).toBeNull()
  })
})

const named = (link: string) => {
  const read = readLink(link)
  if (!read) throw new Error(link)
  return { ...nameOf(read), untitled: untitled(read) }
}

describe('the name of music', () => {
  it.each([
    ['https://somebody.bandcamp.com/album/rain-on-tin', 'Rain on tin', 'Somebody'],
    ['https://soundcloud.com/night-shift/harbour-lights?utm=x', 'Harbour lights', 'Night shift'],
    ['https://example.org/music/Thunder%20Road.mp3', 'Thunder Road', ''],
    ['https://example.org/watch/8812', '', ''],
    ['https://example.org/%E0%A4%A', '', ''],
    ['https://example.org/', '', ''],
    [`https://youtu.be/${VIDEO}`, '', ''],
  ])('is read from %s', (link, title, by) => {
    expect(named(link)).toMatchObject({ title, by })
  })

  it('says at least what it is', () => {
    expect(named(`https://youtu.be/${VIDEO}`).untitled).toBe('A video on YouTube')
    expect(named(`https://open.spotify.com/album/${SPOTIFY}`).untitled).toBe('An album on Spotify')
    expect(named('https://example.org/').untitled).toBe('Music at example.org')
  })
})

it('searches for the exact words', () => {
  expect(searchAt('YouTube', 'rock & roll?')).toBe('https://www.youtube.com/results?search_query=rock+%26+roll%3F')
  expect(searchAt('Spotify', 'rock & roll?')).toBe('https://open.spotify.com/search/rock%20%26%20roll%3F')
})
