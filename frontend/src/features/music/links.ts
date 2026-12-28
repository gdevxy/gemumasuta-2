export type Provider = 'YouTube' | 'Spotify'
export type Kind = 'video' | 'playlist' | 'track' | 'album' | 'episode' | 'show' | 'artist'

export interface MusicLink {
  /** Where it opens in a tab of its own. */
  address: string
  host: string
  /** What can be played on this page, or null for everything else that has an address. */
  player: { by: Provider; kind: Kind; address: string } | null
}

const YOUTUBE = ['youtube.com', 'youtube-nocookie.com', 'youtu.be']
const VIDEO = /^[\w-]{11}$/
const PLAYLIST = /^[\w-]{12,64}$/
const VIDEO_PATHS = ['embed', 'live', 'shorts', 'v']

const SPOTIFY = 'open.spotify.com'
const SPOTIFY_ID = /^[a-zA-Z0-9]{22}$/
const SPOTIFY_KINDS: readonly Kind[] = ['track', 'album', 'playlist', 'episode', 'show', 'artist']

const LONGEST = 1000

const partsOf = ({ pathname }: URL) => pathname.split('/').filter(Boolean)
const matching = (pattern: RegExp, text: string | null | undefined) => (text && pattern.test(text) ? text : null)
const isAt = (host: string, site: string) => host === site || host.endsWith(`.${site}`)

function youtube(url: URL): MusicLink['player'] {
  const [first = '', second] = partsOf(url)
  const video = matching(VIDEO, isAt(url.hostname, 'youtu.be') ? first : VIDEO_PATHS.includes(first) ? second : url.searchParams.get('v'))
  const list = matching(PLAYLIST, url.searchParams.get('list'))
  const always = { autoplay: '1', loop: '1', playsinline: '1' }
  const at = (path: string, more: Record<string, string>) => `https://www.youtube-nocookie.com/embed/${path}?${new URLSearchParams({ ...always, ...more })}`
  if (video) return { by: 'YouTube', kind: list ? 'playlist' : 'video', address: at(video, list ? { list } : { playlist: video }) }
  return list ? { by: 'YouTube', kind: 'playlist', address: at('videoseries', { list }) } : null
}

function spotify(url: URL): MusicLink['player'] {
  const parts = partsOf(url).filter((part, index) => !(index === 0 && (part === 'embed' || part.startsWith('intl-'))))
  const kind = SPOTIFY_KINDS.find((one) => one === parts[0])
  const id = matching(SPOTIFY_ID, parts[1])
  return kind && id ? { by: 'Spotify', kind, address: `https://open.spotify.com/embed/${kind}/${id}` } : null
}

/** Addresses copied from the address bar of a phone often lack their beginning. */
const complete = (text: string) => (/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`)

/** Understands what was pasted. The address of a player is built from the checked id alone. */
export function readLink(pasted: string | null | undefined): MusicLink | null {
  const text = pasted?.trim() ?? ''
  if (!text || /\s/.test(text) || !URL.canParse(complete(text))) return null
  const url = new URL(complete(text))
  if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.') || url.href.length > LONGEST) return null
  const host = url.hostname.replace(/^www\./, '')
  const player = YOUTUBE.some((site) => isAt(host, site)) ? youtube(url) : host === SPOTIFY ? spotify(url) : null
  return { address: url.href, host, player }
}

const ARTICLES: Partial<Record<Kind, string>> = { album: 'An', episode: 'An', artist: 'An' }
const NOT_NAMES = /^(track|tracks|album|albums|music|watch|listen|play|index|sets|\d+)$/i

function inWords(slug: string) {
  let plain = slug
  try {
    plain = decodeURIComponent(slug)
  } catch {
    return ''
  }
  const words = plain.replace(/\.[a-z\d]{2,4}$/i, '').replace(/[-_+]+/g, ' ').trim()
  return /\p{L}{2}/u.test(words) && !NOT_NAMES.test(words) ? words.charAt(0).toUpperCase() + words.slice(1) : ''
}

/** What an address says about the music, without asking anybody. `title` is empty when it says nothing. */
export function nameOf({ address, host, player }: MusicLink): { title: string; by: string } {
  if (player) return { title: '', by: '' }
  const parts = partsOf(new URL(address))
  const title = inWords(parts.at(-1) ?? '')
  if (host === 'soundcloud.com') return parts.length > 1 ? { title, by: inWords(parts[0] ?? '') } : { title: '', by: title }
  if (host.endsWith('.bandcamp.com')) return { title, by: inWords(host.replace('.bandcamp.com', '')) }
  return { title, by: '' }
}

/** For music nobody gave a name. */
export const untitled = ({ host, player }: MusicLink) =>
  player ? `${ARTICLES[player.kind] ?? 'A'} ${player.kind} on ${player.by}` : `Music at ${host}`

export const searchAt = (provider: Provider, words: string) =>
  provider === 'YouTube' ? `https://www.youtube.com/results?${new URLSearchParams({ search_query: words })}` : `https://open.spotify.com/search/${encodeURIComponent(words)}`
