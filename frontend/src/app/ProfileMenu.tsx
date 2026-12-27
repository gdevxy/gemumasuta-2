import * as Menu from '@radix-ui/react-dropdown-menu'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAiSources } from '@/api/ai'
import { useConnections } from '@/api/connection'
import { explain } from '@/api/client'
import type { Connection, Language, Me } from '@/api/contract'
import { useChangeMe, useMe, useSignOut } from '@/api/identity'
import { useSavers } from '@/editing'
import { Flag, LanguageItems, nameOf, useUsualLanguage } from '@/language'
import { ButtonLink, classes, Icon, type IconName, useToast, Vignette, VignetteArt } from '@/ui'
import { MENU, MENU_ITEM } from '@/ui/menu'
import { whoWorks } from './whoWorks'

const Entry = ({ to, icon, children }: { to: string; icon: IconName; children: ReactNode }) => (
  <Menu.Item asChild>
    <Link to={to} className={MENU_ITEM}>
      <span className="grid w-6 place-items-center text-mute"><Icon name={icon} /></span>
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
        <span className="mt-0.5 grid w-6 place-items-center text-mute"><Icon name="companion" /></span>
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

const MyLanguage = ({ language, returned, onOpen }: { language: Language; returned: boolean; onOpen: () => void }) => {
  const entry = useRef<HTMLDivElement>(null)
  useEffect(() => { if (returned) entry.current?.focus({ preventScroll: true }) }, [returned])
  return (
    <Menu.Item ref={entry} aria-haspopup="menu" aria-expanded={false} className={MENU_ITEM}
      onSelect={(event) => { event.preventDefault(); onOpen() }}
      onKeyDown={(event) => { if (event.key === 'ArrowRight') onOpen() }}>
      <Flag of={language} />
      <span className="flex-1">I play in</span>
      <span lang={language} className="font-medium text-mute">{nameOf(language)}</span>
      <span className="-mr-1 text-mute"><Icon name="forward" size={16} /></span>
    </Menu.Item>
  )
}

/** Takes the place of the whole menu, so that nothing moves and there is room for a finger on every language. */
const ChooseLanguage = ({ language, onChoose, onBack }: { language: Language; onChoose: (language: Language) => void; onBack: () => void }) => (
  <div className="animate-[fade_.2s]" onKeyDown={(event) => { if (event.key === 'ArrowLeft') onBack() }}>
    <Menu.Item className={MENU_ITEM} onSelect={(event) => { event.preventDefault(); onBack() }}>
      <span className="grid w-6 place-items-center text-mute"><Icon name="back" /></span>
      I play in<span className="sr-only">, back to your menu</span>
    </Menu.Item>
    <Menu.Separator className="mx-1.5 my-1.5 h-px bg-line" />
    <LanguageItems label="I play in" chosen={language} onChoose={onChoose} staysOpen />
    <p className="px-3 pt-2 pb-1.5 text-[15px] leading-snug text-pretty text-mute">New stories are written in it. The ones you have keep theirs.</p>
  </div>
)

type View = 'menu' | 'languages' | 'returned'

/** Everything about the person, not about a story. */
export const ProfileMenu = ({ className }: { className?: string }) => {
  const { data: me } = useMe()
  const savers = useSavers()
  const signOut = useSignOut()
  const changeMe = useChangeMe()
  const language = useUsualLanguage()
  const panel = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>('menu')
  const [height, setHeight] = useState('')
  const toast = useToast()
  if (me === undefined) return null
  if (me === null) return <ButtonLink to="/sign-in" icon="person" className={className}>Sign in</ButtonLink>

  const leave = async () => {
    await savers.flush()
    signOut.mutate(undefined, { onError: () => toast("Signing out didn't work. Try again.") })
  }
  const openLanguages = () => {
    if (panel.current) setHeight(getComputedStyle(panel.current).height)
    setView('languages')
  }
  const goBack = () => setView('returned')
  const choose = (chosen: Language) => {
    goBack()
    if (chosen !== me.language) changeMe.mutateAsync({ language: chosen }).catch((error: unknown) => toast(`Not saved. ${explain(error)}`))
  }
  return (
    <Menu.Root modal={false} onOpenChange={(open) => { if (open) setView('menu') }}>
      <Menu.Trigger aria-label={`Your menu, ${me.name}`} className={classes('group/me grid size-11 shrink-0 place-items-center rounded-full', className)}>
        <Vignette of={me} className="size-10 transition-transform duration-300 group-hover/me:scale-108 group-data-[state=open]/me:scale-108" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content ref={panel} align="end" sideOffset={10} collisionPadding={12} loop style={view === 'languages' ? { minHeight: height } : undefined}
          onEscapeKeyDown={(event) => { if (view !== 'languages') return; event.preventDefault(); goBack() }}
          className={classes(MENU, 'w-[min(344px,calc(100vw-24px))]')}>
          {view === 'languages' ? <ChooseLanguage language={language} onChoose={choose} onBack={goBack} /> : (
            <>
              <Card me={me} />
              <Menu.Group className="mt-1.5">
                <Entry to="/profile" icon="person">My profile</Entry>
                <MyLanguage language={language} returned={view === 'returned'} onOpen={openLanguages} />
                <MyAi />
              </Menu.Group>
              <Menu.Separator className="mx-1.5 my-1.5 h-px bg-line" />
              <Entry to="/credits" icon="scroll">Credits</Entry>
              <Menu.Separator className="mx-1.5 my-1.5 h-px bg-line" />
              <Menu.Item className={classes(MENU_ITEM, 'text-warn')} disabled={signOut.isPending} onSelect={() => void leave()}>
                <span className="grid w-6 place-items-center"><Icon name="leave" /></span>Sign out
              </Menu.Item>
            </>
          )}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
