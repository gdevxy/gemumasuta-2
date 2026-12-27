import * as Menu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useConnections } from '@/api/connection'
import type { Me } from '@/api/contract'
import { useMe, useSignOut } from '@/api/identity'
import { useSavers } from '@/editing'
import { ButtonLink, classes, Icon, type IconName, useToast, Vignette, VignetteArt } from '@/ui'

const ITEM = 'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[min(var(--round-panel),12px)] px-3 text-left font-semibold outline-none data-highlighted:bg-soft-strong data-disabled:opacity-55'

/** One more entry of the menu is one more line here. */
const Entry = ({ to, icon, note, children }: { to: string; icon: IconName; note?: ReactNode; children: ReactNode }) => (
  <Menu.Item asChild>
    <Link to={to} className={ITEM}>
      <span className="text-mute"><Icon name={icon} /></span>
      <span className="flex-1">{children}</span>
      {note}
    </Link>
  </Menu.Item>
)

const AssistantState = () => {
  const { data: connections } = useConnections()
  if (!connections) return null
  const [latest] = connections
  return (
    <span className="flex min-w-0 items-center gap-2 text-[15px] font-medium text-mute">
      {latest && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-known" />}
      <span className="max-w-28 truncate">{latest ? latest.assistant : 'Not connected'}</span>
    </span>
  )
}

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
          className="profile-menu z-40 w-[min(330px,calc(100vw-24px))] rounded-[min(var(--round-panel),20px)] border border-line bg-sheet p-1.5 text-ink outline-none">
          <Card me={me} />
          <Menu.Group className="mt-1.5">
            <Entry to="/profile" icon="person">My profile</Entry>
            <Entry to="/connect" icon="companion" note={<AssistantState />}>My assistant</Entry>
          </Menu.Group>
          <Menu.Separator className="mx-1.5 my-1.5 h-px bg-line" />
          <Entry to="/credits" icon="scroll">Credits</Entry>
          <Menu.Separator className="mx-1.5 my-1.5 h-px bg-line" />
          <Menu.Item className={classes(ITEM, 'text-warn')} disabled={signOut.isPending} onSelect={() => void leave()}>
            <Icon name="leave" />Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
