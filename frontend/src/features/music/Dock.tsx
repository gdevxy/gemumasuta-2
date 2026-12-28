import * as Menu from '@radix-ui/react-dropdown-menu'
import { useEffect, useRef } from 'react'
import type { Track } from '@/api/contract'
import { Icon, IconButton } from '@/ui'
import { MENU, MENU_ITEM } from '@/ui/menu'
import { useRoom } from '@/ui/room'
import { type MusicLink, type Provider, readLink } from './links'
import './music.css'
import { ProviderMark } from './ProviderMark'
import { Sleeve } from './Sleeve'
import { useDockPlace, useOwnRoom } from './useDockPlace'

/** What each player needs to work, and nothing else. */
const LEAVE: Record<Provider, { sandbox: string; allow: string }> = {
  YouTube: { sandbox: 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation', allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture' },
  Spotify: { sandbox: 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox', allow: 'autoplay; encrypted-media' },
}

/** YouTube plays nothing for a page that does not say who it is, so this one frame hears the name of the site, and never more. */
const Player = ({ track, player }: { track: Track; player: NonNullable<MusicLink['player']> }) => (
  <iframe key={player.address} src={player.address} title={`${track.title} on ${player.by}`} referrerPolicy="strict-origin-when-cross-origin" {...LEAVE[player.by]} />
)

interface Props { track: Track; others: Track[]; onChange: (track: Track) => void; onStop: () => void }

/** What plays right now, with the player of whoever plays it always in sight. */
export function Dock({ track, others, onChange, onStop }: Props) {
  const dock = useRef<HTMLElement>(null)
  const place = useDockPlace()
  const isRoomy = useRoom('wide')
  useOwnRoom(dock, place)
  useEffect(() => {
    if (place === 'page') dock.current?.scrollIntoView({ block: 'end' })
  }, [place, track.id])

  const link = readLink(track.link)
  if (!link?.player) return null
  const { by } = link.player
  const next = others[(others.findIndex(({ id }) => id === track.id) + 1) % others.length]
  const rest = others.filter(({ id }) => id !== track.id)

  return (
    <section ref={dock} aria-label="Music that plays" className="dock" data-place={place} data-by={by} data-roomy={isRoomy || undefined}>
      <div className="grid min-w-0 gap-1.5">
        <div className="dock-words flex min-w-0 items-center gap-3">
          <Sleeve track={track} turning className="size-12 max-[400px]:size-10" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="dock-title line-clamp-2 font-bold [overflow-wrap:anywhere]">{track.title}</p>
            {track.by && <p className="mt-0.5 truncate text-[15px] text-mute">{track.by}</p>}
          </div>
          <div className="dock-buttons flex shrink-0">
            {next && next.id !== track.id && <IconButton icon="next" label={`Next: ${next.title}`} onClick={() => onChange(next)} />}
            <Menu.Root modal={false}>
              <Menu.Trigger asChild><IconButton icon="list" label="Other music" /></Menu.Trigger>
              <Menu.Portal>
                <Menu.Content side="top" align="end" sideOffset={8} collisionPadding={12} className={`${MENU} w-[min(340px,calc(100vw-24px))]`}>
                  {rest.map((other) => (
                    <Menu.Item key={other.id} className={`${MENU_ITEM} py-1.5`} onSelect={() => onChange(other)}>
                      <Sleeve track={other} className="size-10" />
                      <span className="min-w-0 flex-1 leading-tight"><span className="block truncate">{other.title}</span>{other.by && <span className="block truncate text-[15px] font-medium text-mute">{other.by}</span>}</span>
                      {other.during === 'FIGHT' && <span className="text-mute"><Icon name="swords" size={18} /><span className="sr-only">for a fight</span></span>}
                    </Menu.Item>
                  ))}
                  <Menu.Item asChild>
                    <a href={link.address} target="_blank" rel="noreferrer" className={MENU_ITEM}><span className="grid w-10 place-items-center"><ProviderMark of={by} /></span>Open on {by}</a>
                  </Menu.Item>
                </Menu.Content>
              </Menu.Portal>
            </Menu.Root>
            <IconButton icon="stop" label="Stop the music" onClick={onStop} />
          </div>
        </div>
        {by === 'Spotify' && <p className="text-[15px] leading-snug text-mute">Spotify begins with its own play button.</p>}
      </div>
      <Player track={track} player={link.player} />
    </section>
  )
}
