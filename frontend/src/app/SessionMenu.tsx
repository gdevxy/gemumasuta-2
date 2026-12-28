import * as Menu from '@radix-ui/react-dropdown-menu'
import { Link, useLocation } from 'react-router'
import type { Id, SessionCard } from '@/api/contract'
import { classes, Icon, StoryText } from '@/ui'
import { MENU, MENU_ITEM } from '@/ui/menu'

const PAGES: [RegExp, string][] = [[/\/(play|fight\/[^/]+)$/, '/play'], [/\/afterwards$/, '/afterwards']]

export const sameKindOfPage = (pathname: string, sessionId: Id) =>
  `/sessions/${sessionId}${PAGES.find(([page]) => page.test(pathname))?.[1] ?? ''}`

interface Props { story: string; open: Pick<SessionCard, 'id' | 'number' | 'title'>; sessions: SessionCard[] }

/** Names the story and its open session in the bar, and leads to the other sessions. */
export const SessionMenu = ({ story, open, sessions }: Props) => {
  const { pathname } = useLocation()
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="group/sessions flex min-h-13 max-w-full min-w-0 flex-col items-start justify-center text-left sm:min-h-[66px]">
        <span className="one-line max-w-full py-0! font-display text-[21px] leading-[1.25]!"><StoryText or="Untitled story">{story}</StoryText></span>
        <span className="flex max-w-full items-center gap-1 text-[15px] leading-5 font-semibold text-mute transition-colors group-hover/sessions:text-ink group-data-[state=open]/sessions:text-ink">
          <span className="truncate"><span className="max-lg:sr-only">Session </span>{open.number}<span aria-hidden="true"> · </span><StoryText or="Untitled session">{open.title}</StoryText></span>
          <span className="shrink-0 transition-transform group-data-[state=open]/sessions:rotate-180"><Icon name="down" size={16} /></span>
        </span>
        <span className="sr-only">. Change session</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={6} collisionPadding={12} loop className={classes(MENU, 'w-[min(420px,calc(100vw-24px))]')}>
          <Menu.Label className="px-3 pt-2 pb-1.5 text-[15px] font-semibold text-mute">Sessions</Menu.Label>
          <Menu.Group className="grid gap-0.5">
            {sessions.map(({ id, number, title }) => (
              <Menu.Item key={id} asChild>
                <Link to={sameKindOfPage(pathname, id)} aria-current={id === open.id ? 'true' : undefined}
                  className={classes(MENU_ITEM, 'py-2 leading-tight', id === open.id && 'bg-accent text-on-accent data-highlighted:bg-accent-strong!')}>
                  <span className={classes('w-7 shrink-0 text-center font-display text-heading', id !== open.id && 'text-mute')}>{number}</span>
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <StoryText or="Untitled session">{id === open.id ? open.title : title}</StoryText>
                    {id === open.id && <span className="mt-1 flex items-center gap-1 text-[15px] font-bold"><Icon name="place" size={18} />You are here</span>}
                  </span>
                </Link>
              </Menu.Item>
            ))}
          </Menu.Group>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
