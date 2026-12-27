import * as Menu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAiSources } from '@/api/ai'
import { useConnections } from '@/api/connection'
import type { Connection, Me } from '@/api/contract'
import { useMe, useSignOut } from '@/api/identity'
import { useSavers } from '@/editing'
import { ButtonLink, classes, Icon, type IconName, useToast, Vignette, VignetteArt } from '@/ui'
import { MENU, MENU_ITEM } from '@/ui/menu'
import { whoWorks } from './whoWorks'

const Entry = ({ to, icon, children }: { to: string; icon: IconName; children: ReactNode }) => (
  <Menu.Item asChild>
    <Link to={to} className={MENU_ITEM}>
      <span className="text-mute"><Icon name={icon} /></span>
      <span className="flex-1">{children}</span>
    </Link>
  </Menu.Item>
)

/** Its two lines keep their place while nothing is known yet, so the menu never jumps. */
const MyAi = () => {
  const { data: sources } = useAiSources()
  const { data: connections } = useConnections()
  return (
    <Menu.Item asChild>
      <Link to="/ai" className={classes(MENU_ITEM, 'items-start! py-2.5')}>
        <span className="mt-0.5 text-mute"><Icon name="companion" /></span>
        <span className="min-w-0 flex-1">
          <span className="block">My AI</span>
          <span className="block text-[15px] leading-[22px] font-medium tracking-[-0.01em] in-data-[game=paranoia-perfect]:text-[14px] text-mute">
            <span className="block min-h-[22px]">{sources && <>{whoWorks(sources)}<span className="sr-only">.</span></>}</span>
            <span className="flex min-h-[22px]">{connections && <Connected connections={connections} />}</span>
          </span>
        </span>
      </Link>
    </Menu.Item>
  )
}

const Connected = ({ connections: [latest, ...others] }: { connections: Connection[] }) => latest ? (
  <>
    <span className="shrink-0 whitespace-pre">Connected to </span>
    <span className="truncate">{latest.assistant}</span>
    {others.length > 0 && <span className="shrink-0 whitespace-pre"> and {others.length} more</span>}
  </>
) : 'No assistant connected'

const Card = ({ me }: { me: Me }) => (
  <div className="relative isolate grid justify-items-center overflow-hidden rounded-[min(var(--round-panel),14px)] bg-black px-4 pt-6 pb-4 text-center text-white">
    <VignetteArt of={me} className="-z-2 scale-110 blur-[3px]" />
    <span className="absolute inset-0 -z-1 bg-[linear-gradient(0deg,rgb(0_0_0/.88)_12%,rgb(0_0_0/.5)_60%,rgb(0_0_0/.25))]" />
    <Vignette of={me} className="size-22" />
    <p className="mt-3 max-w-full font-display text-heading text-balance wrap-anywhere">{me.name}</p>
    {me.email && <p className="mt-0.5 max-w-full truncate text-[15px] text-white/80">{me.email}</p>}
  </div>
)

/** Everything about the person, not about a story. */
export const ProfileMenu = ({ className }: { className?: string }) => {
  const { data: me } = useMe()
  const savers = useSavers()
  const signOut = useSignOut()
  const toast = useToast()
  if (me === undefined) return null
  if (me === null) return <ButtonLink to="/sign-in" icon="person" className={className}>Sign in</ButtonLink>

  const leave = async () => {
    await savers.flush()
    signOut.mutate(undefined, { onError: () => toast("Signing out didn't work. Try again.") })
  }
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger aria-label={`Your menu, ${me.name}`} className={classes('group/me grid size-11 shrink-0 place-items-center rounded-full', className)}>
        <Vignette of={me} className="size-10 transition-transform duration-300 group-hover/me:scale-108 group-data-[state=open]/me:scale-108" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={10} collisionPadding={12} loop
          className={classes(MENU, 'w-[min(344px,calc(100vw-24px))]')}>
          <Card me={me} />
          <Menu.Group className="mt-1.5">
            <Entry to="/profile" icon="person">My profile</Entry>
            <MyAi />
          </Menu.Group>
          <Menu.Separator className="mx-1.5 my-1.5 h-px bg-line" />
          <Entry to="/credits" icon="scroll">Credits</Entry>
          <Menu.Separator className="mx-1.5 my-1.5 h-px bg-line" />
          <Menu.Item className={classes(MENU_ITEM, 'text-warn')} disabled={signOut.isPending} onSelect={() => void leave()}>
            <Icon name="leave" />Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
