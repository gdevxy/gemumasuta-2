import { type ReactNode, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import type { ConnectedSignIn, Me } from '@/api/contract'
import { explain } from '@/api/client'
import { isKnownSignIn, SIGN_IN_NAMES, useChangeMe, useMe, useSignInOptions, useSignIns } from '@/api/identity'
import { PageBar } from '@/app/PageBar'
import { Section } from '@/app/Section'
import { LanguageChoice, useUsualLanguage } from '@/language'
import { Backdrop, type Bearer, classes, Icon, TextField, useToast, Vignette, VignetteArt, VIGNETTES, vignetteOf } from '@/ui'
import { DeleteAccount } from './DeleteAccount'
import { useOutcome } from './outcome'
import { WaysToSignIn } from './WaysToSignIn'

const LONGEST_NAME = 60

const Hero = ({ me }: { me: Me }) => (
  <div className="relative isolate flex min-h-[clamp(260px,40vh,400px)] items-end overflow-hidden rounded-panel bg-black p-[clamp(20px,3vw,40px)] text-white">
    <VignetteArt key={vignetteOf(me).mood} of={me} className="-z-2 animate-[fade_.6s]" />
    <span aria-hidden="true" className="absolute inset-0 -z-1 bg-[linear-gradient(0deg,rgb(0_0_0/.86),rgb(0_0_0/.35)_60%,rgb(0_0_0/.1))]" />
    <div className="flex min-w-0 flex-wrap items-end gap-x-7 gap-y-4">
      <Vignette of={me} className="size-[clamp(104px,14vw,168px)]" />
      <div className="min-w-0 pb-1">
        <h1 className="font-display text-[clamp(40px,5.4vw,84px)] text-balance wrap-anywhere">{me.name}</h1>
        {me.email && <p className="mt-1 text-lg wrap-anywhere text-white/85">{me.email}</p>}
      </div>
    </div>
  </div>
)

const Choice = ({ of, chosen, onChoose, children }: { of: Bearer; chosen: boolean; onChoose: () => void; children: ReactNode }) => (
  <label className="group/place relative grid cursor-pointer content-start justify-items-center gap-2 text-center">
    <input type="radio" name="vignette" checked={chosen} onChange={onChoose} className="peer sr-only" />
    <span className={classes('relative rounded-full p-1.5 transition-shadow peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-(--focus)', chosen && 'shadow-[inset_0_0_0_3px_var(--ink)]')}>
      <Vignette of={of} className="size-20 transition-transform duration-300 group-hover/place:scale-105" />
      {chosen && <span className="absolute right-0 bottom-0 grid size-7 place-items-center rounded-full bg-ink text-ground"><Icon name="check" size={18} /></span>}
    </span>
    <span className={classes('leading-tight', chosen ? 'font-bold' : 'text-mute group-hover/place:text-ink')}>{children}</span>
  </label>
)

type Look = Partial<Pick<Me, 'vignette' | 'picture'>>

const picturesOf = (signIns: ConnectedSignIn[]) =>
  signIns.flatMap(({ provider, picture }) => picture && isKnownSignIn(provider) ? [{ provider, id: picture }] : [])

const Looks = ({ me, signIns, onChoose }: { me: Me; signIns: ConnectedSignIn[]; onChoose: (look: Look) => void }) => (
  <fieldset>
    <legend className="sr-only">Your picture</legend>
    <div className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-x-1.5 gap-y-5">
      {picturesOf(signIns).map((picture) => (
        <Choice key={picture.provider} of={{ name: me.name, vignette: me.vignette, picture }} chosen={me.picture?.provider === picture.provider} onChoose={() => onChoose({ picture })}>
          From {SIGN_IN_NAMES[picture.provider]}
        </Choice>
      ))}
      {VIGNETTES.map(({ mood, name }) => (
        <Choice key={mood} of={{ name: me.name, vignette: mood }} chosen={!me.picture && mood === vignetteOf(me).mood} onChoose={() => onChoose({ vignette: mood, ...(me.picture && { picture: null }) })}>
          {name}
        </Choice>
      ))}
    </div>
  </fieldset>
)

const useSayNotSaved = () => {
  const toast = useToast()
  return (error: Error) => toast(`Not saved. ${explain(error)}`)
}

/** Shows what is typed only until it is saved, because the name can also change without it. */
const Name = ({ me }: { me: Me }) => {
  const [typed, setTyped] = useState<string | null>(null)
  const rename = useChangeMe()
  const onError = useSayNotSaved()
  const saveName = () => {
    if (typed === null) return
    if (typed.trim() === me.name) return setTyped(null)
    rename.mutate({ name: typed }, { onSuccess: () => setTyped((now) => now === typed ? null : now), onError })
  }
  return (
    <TextField label="Your name" hideLabel maxLength={LONGEST_NAME} autoComplete="nickname" value={typed ?? me.name} onChange={setTyped} className="max-w-[560px]"
      onBlur={saveName} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} />
  )
}

const Profile = ({ me }: { me: Me }) => {
  const redecorate = useChangeMe()
  const translate = useChangeMe()
  const language = useUsualLanguage()
  const onError = useSayNotSaved()
  const outcome = useOutcome()
  const signIns = useSignIns()
  const options = useSignInOptions()
  return (
    <>
      <Hero me={me} />
      <Section id="name" title="Name" line="Leave it empty to use the name of your account.">
        <Name me={me} />
      </Section>
      <Section id="language" title="Language" line="New stories are written in it. The ones you have keep theirs.">
        <LanguageChoice chosen={language} onChoose={(chosen) => translate.mutate({ language: chosen }, { onError })} />
      </Section>
      {!signIns.isPending && (
        <Section id="vignette" title="Picture" line="Your initials in front of a place, or the picture of an account you sign in with. Only you see it.">
          <Looks me={me} signIns={signIns.data ?? []} onChoose={(look) => redecorate.mutate(look, { onError })} />
        </Section>
      )}
      {!signIns.isPending && !options.isPending && signIns.data !== null && (
        <>
          <WaysToSignIn outcome={outcome} signIns={signIns} options={options} />
          <DeleteAccount />
        </>
      )}
    </>
  )
}

export const ProfilePage = () => {
  const { data: me } = useMe()
  const { hash } = useLocation()
  if (hash === '#sources') return <Navigate to="/ai#keys" replace />
  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop mood="SKYLINE" tone="quiet" />
      <PageBar />
      <main className="gutter pb-20"><div className="mx-auto max-w-[1080px]">{me && <Profile me={me} />}</div></main>
    </div>
  )
}
