import * as Menu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAiSources } from '@/api/ai'
import { useConnections } from '@/api/connection'
import type { AiProvider, AiSources, Connection, Me } from '@/api/contract'
import { useMe, useSignOut } from '@/api/identity'
import { useShelf } from '@/api/books'
import { useRemoval, useSavers } from '@/editing'
import { Flag, nameOf, useUsualLanguage } from '@/language'
import { type Brand, brandOfAssistant, BrandMark, ButtonLink, classes, Icon, type IconName, useToast, Vignette, VignetteArt } from '@/ui'
import { MENU, MENU_ITEM } from '@/ui/menu'
import { COFFEE } from './coffee'
import { useGoodbye } from './goodbye'
import { whoIsConnected, whoWorks } from './whoWorks'

const Entry = ({ to, icon, label, end, outside = false, children }: { to: string; icon: IconName; label?: string; end?: ReactNode; outside?: boolean; children: ReactNode }) => (
  <Menu.Item asChild>
    <Link to={to} aria-label={label} className={MENU_ITEM} {...(outside && { target: '_blank', rel: 'noreferrer' })}>
      <span className="grid w-6 place-items-center text-mute"><Icon name={icon} /></span>
      <span className="flex-1">{children}</span>
      {end}
    </Link>
  </Menu.Item>
)

const BRANDS: Record<AiProvider, Brand> = { GEMINI: 'gemini', OPENAI: 'openai' }

/** Its two lines keep their place while nothing is known yet, so the menu never jumps. */
const Ai = () => {
  const { data: sources } = useAiSources()
  const { data: connections } = useConnections()
  return (
    <Menu.Item asChild>
      <Link to="/ai" className={classes(MENU_ITEM, 'items-start! py-2.5')}>
        <span className="mt-0.5 grid w-6 place-items-center text-mute"><Icon name="companion" /></span>
        <span className="min-w-0 flex-1">
          <span className="block">AI</span>
          <span className="mt-1 block text-[15px] leading-6 font-semibold tracking-[-0.01em] in-data-[game=paranoia-perfect]:text-[14px]">
            <span className="block min-h-6">{sources && <><span className="sr-only">{whoWorks(sources)}. </span><Workers sources={sources} /></>}</span>
            <span className="block min-h-6">{connections && <><span className="sr-only">{whoIsConnected(connections)}</span><Connected connections={connections} /></>}</span>
          </span>
        </span>
      </Link>
    </Menu.Item>
  )
}

/** Has its place before the shelf is known, so that nothing below it moves. */
const Sourcebooks = () => useShelf().data !== null && <Entry to="/books" icon="books">Sourcebooks</Entry>

const LINE = 'flex h-6 items-center gap-1.5'

const Workers = ({ sources: { providers, painting, writing } }: { sources: AiSources }) => {
  const nameOfSource = (chosen: AiProvider) => providers.find(({ provider }) => provider === chosen)?.name
  const work: { by: AiProvider; icons: IconName[] }[] = painting === writing && painting
    ? [{ by: painting, icons: ['brush', 'pen'] }]
    : [...(painting ? [{ by: painting, icons: ['brush' as const] }] : []), ...(writing ? [{ by: writing, icons: ['pen' as const] }] : [])]
  if (work.length === 0) return <span aria-hidden="true" className={classes(LINE, 'font-medium text-mute')}><Icon name="lock" size={16} />No key yet</span>
  return (
    <span aria-hidden="true" className="flex gap-4">
      {work.map(({ by, icons }) => (
        <span key={by} className={LINE}>
          <span className="flex gap-1 text-mute">{icons.map((icon) => <Icon key={icon} name={icon} size={16} />)}</span>
          <BrandMark of={BRANDS[by]} className="size-4" />{nameOfSource(by)}
        </span>
      ))}
    </span>
  )
}

const Connected = ({ connections: [latest, ...others] }: { connections: Connection[] }) => {
  if (!latest) return <span aria-hidden="true" className={classes(LINE, 'font-medium text-mute')}><Icon name="plug" size={16} />No assistant yet</span>
  const brand = brandOfAssistant(latest)
  return (
    <span aria-hidden="true" className={LINE}>
      <span className="text-known"><Icon name="plug" size={16} /></span>
      {brand && <BrandMark of={brand} className="size-4" />}
      <span className="truncate">{latest.assistant}</span>
      {others.length > 0 && <span className="shrink-0 rounded-full bg-soft px-1.5 text-[13px] leading-5 text-mute">+{others.length}</span>}
    </span>
  )
}

const Card = ({ me }: { me: Me }) => (
  <div className="relative isolate grid justify-items-center overflow-hidden rounded-[min(var(--round-panel),14px)] bg-black px-4 pt-6 pb-4 text-center text-white">
    <VignetteArt of={me} small className="-z-2 scale-110 blur-[3px]" />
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
  const { finish } = useRemoval()
  const sayGoodbye = useGoodbye()
  const signOut = useSignOut()
  const language = useUsualLanguage()
  const toast = useToast()
  if (me === undefined) return null
  if (me === null) return <ButtonLink to="/sign-in" icon="person" className={className}>Sign in</ButtonLink>

  const leave = async () => {
    await Promise.all([savers.flush(), finish()])
    if (savers.hasUnsafeWork()) return toast('Not everything is saved yet, so you are still signed in.')
    try {
      await signOut.mutateAsync()
    } catch {
      return toast("Signing out didn't work. Try again.")
    }
    await sayGoodbye()
    toast('You are signed out')
  }
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger aria-label={`Your menu, ${me.name}`} className={classes('group/me grid size-11 shrink-0 place-items-center rounded-full', className)}>
        <Vignette of={me} className="size-10 transition-transform duration-300 group-hover/me:scale-108 group-data-[state=open]/me:scale-108" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={10} collisionPadding={12} loop className={classes(MENU, 'w-[min(344px,calc(100vw-24px))]')}>
          <Card me={me} />
          <Menu.Group className="mt-1.5">
            <Entry to="/profile" icon="person" label={`Profile, you play in ${nameOf(language)}`} end={<Flag of={language} className="h-5! w-7.5!" />}>Profile</Entry>
            <Sourcebooks />
            <Ai />
          </Menu.Group>
          <Menu.Separator className="mx-1.5 my-1.5 h-px bg-line" />
          <Entry to="/credits" icon="scroll">Credits</Entry>
          <Entry to={COFFEE} icon="cup" outside end={<span className="text-mute"><Icon name="outside" size={16} /></span>}>Buy me a coffee</Entry>
          <Menu.Item className={classes(MENU_ITEM, 'text-warn')} disabled={signOut.isPending} onSelect={() => void leave()}>
            <span className="grid w-6 place-items-center"><Icon name="leave" /></span>Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
