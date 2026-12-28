import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { hasStatus } from '@/api/client'
import type { Game, Language, Outline, SceneDraft } from '@/api/contract'
import { useGames } from '@/api/ruleset'
import { useCreateSession } from '@/api/script'
import { useCreateCampaign } from '@/api/world'
import { Button, Disclosure, EditableText, EntryList, ErrorNote, IconButton, KeepBar, Icon, Portrait, SceneArt, SectionTitle, useFocusAdded, useToast, useWorld } from '@/ui'
import { removeAt, replaceAt } from '@/ui/lists'
import { PersonDetails } from '@/writing/PersonPreview'
import { FightReady, SceneFacts } from '@/writing/SceneFacts'
import { SceneDetails } from '@/writing/ScenePreview'
import { TRUTHS } from '@/writing/behind'
import { blankPerson, blankScene, campaignOf, sessionOf, type StoryPlan, withoutPerson, withoutSecret } from './model'

export function Review({
  plan,
  language,
  picker,
  outline,
  onChange,
  onDone,
}: {
  plan: StoryPlan
  language: Language
  picker: ReactNode
  outline: Outline
  onChange: (patch: Partial<StoryPlan>) => void
  onDone: () => void
}) {
  const toast = useToast()
  const game = useGames().data?.find(({ key }) => key === plan.game)
  const edit = (patch: Partial<Outline>) => onChange({ outline: { ...outline, ...patch } })
  const removeWithUndo = (next: Outline, message: string) => {
    onChange({ outline: next })
    toast(message, { undo: () => onChange({ outline }) })
  }
  const worldIsKept = plan.campaignId !== null

  return (
    <main className="flex flex-1 flex-col">
      <div className="gutter flex-1 pt-8 pb-14">
        <fieldset disabled={worldIsKept} className="min-w-0">
          <legend className="sr-only">The story</legend>
          <div className="max-w-[1000px]">
            <h1 className="sr-only">{outline.title || 'Your new story'}</h1>
            <EditableText
              singleLine
              label="Title of the story"
              placeholder="What is it called?"
              value={outline.title}
              onChange={(title) => edit({ title })}
              className="font-display text-hero"
            />
            <EditableText label="What it is about" value={outline.premise} onChange={(premise) => edit({ premise })} className="mt-3 text-read" />
            <EditableText label="How it should feel" value={outline.tone} onChange={(tone) => edit({ tone })} className="mt-2 text-lg text-mute" />
          </div>
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-lg">Written in {picker}</p>
          <People outline={outline} game={game} onChange={edit} onRemove={(id) => removeWithUndo(withoutPerson(outline, id), 'Person removed')} />
          <Secrets outline={outline} onChange={edit} onRemove={(id) => removeWithUndo(withoutSecret(outline, id), 'Secret removed')} />
        </fieldset>
        <FirstSession outline={outline} onChange={edit} />
      </div>
      <Keep plan={plan} language={language} outline={outline} onChange={onChange} onDone={onDone} />
    </main>
  )
}

interface PartProps {
  outline: Outline
  onChange: (patch: Partial<Outline>) => void
}

function People({ outline, game, onChange, onRemove }: PartProps & { game: Game | undefined; onRemove: (id: string) => void }) {
  const { people } = outline
  const [list, expectOne] = useFocusAdded<HTMLUListElement>(people.length)
  const add = () => {
    expectOne()
    onChange({ people: [...people, blankPerson()] })
  }
  return (
    <section className="mt-12">
      <SectionTitle icon="people" className="mb-3 font-display text-title">Who is in it</SectionTitle>
      <ul ref={list} className="grid gap-2.5 md:grid-cols-2">
        {people.map((person, index) => {
          const edit = (patch: Partial<typeof person>) => onChange({ people: replaceAt(people, index, { ...person, ...patch }) })
          return (
            <li key={person.id} data-entry className="flex flex-col overflow-hidden rounded-panel bg-panel">
              <div className="flex flex-1 items-start gap-4 pr-1.5">
                <div className="relative min-h-44 w-[clamp(84px,10vw,130px)] shrink-0 self-stretch">
                  <Portrait person={person} className="absolute! inset-0 rounded-none!" />
                </div>
                <div className="grid min-w-0 flex-1 gap-1 py-4">
                  <EditableText singleLine label="Name" value={person.name} onChange={(name) => edit({ name })} className="font-display text-[clamp(23px,2.2vw,31px)]" />
                  <EditableText singleLine label="Role" placeholder="Who are they in this story?" value={person.role} onChange={(role) => edit({ role })} className="text-mute" />
                  <dl className="mt-1.5 grid gap-2">
                    {TRUTHS.filter(({ key }) => key !== 'fears').map(({ key, label, field, icon, look }) => (
                      <div key={key} className="grid gap-0.5">
                        <dt className="flex items-center gap-1.5 text-[15px] text-mute"><Icon name={icon} size={17} />{label}</dt>
                        <dd><EditableText label={field} value={person[key]} onChange={(text) => edit({ [key]: text })} className={look} /></dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <IconButton icon="remove" label={`Remove ${person.name || 'this person'}`} className="mt-2" onClick={() => onRemove(person.id)} />
              </div>
              {game && (
                <Disclosure title="Everything about them" className="bg-transparent">
                  <PersonDetails person={person} game={game} onChange={edit} />
                </Disclosure>
              )}
            </li>
          )
        })}
      </ul>
      <Button icon="add" className="mt-3" onClick={add}>
        Add a person
      </Button>
    </section>
  )
}

function Secrets({ outline, onChange, onRemove }: PartProps & { onRemove: (id: string) => void }) {
  const { secrets } = outline
  const [list, expectOne] = useFocusAdded<HTMLUListElement>(secrets.length)
  const add = () => {
    expectOne()
    onChange({ secrets: [...secrets, { id: crypto.randomUUID(), text: '' }] })
  }
  return (
    <section className="mt-12 max-w-[1000px]">
      <SectionTitle icon="lock" className="mb-3 font-display text-title">What only you know</SectionTitle>
      <ul ref={list} className="rounded-panel bg-panel empty:hidden">
        {secrets.map((secret, index) => (
          <li key={secret.id} data-entry className="flex items-start gap-2 border-b border-line py-1.5 pr-1.5 pl-5 last:border-0">
            <EditableText
              label={`Secret ${index + 1}`}
              placeholder="Something nobody at the table knows"
              value={secret.text}
              onChange={(text) => onChange({ secrets: replaceAt(secrets, index, { ...secret, text }) })}
              className="mt-2 min-w-0 flex-1 text-lg"
            />
            <IconButton icon="remove" label={`Remove secret ${index + 1}`} onClick={() => onRemove(secret.id)} />
          </li>
        ))}
      </ul>
      <Button icon="add" className="mt-3" onClick={add}>
        Add a secret
      </Button>
    </section>
  )
}

const hasDetails = ({ lookCloser, notes, moments, people, secrets, fight }: SceneDraft) =>
  fight !== null || [lookCloser, notes, moments, people, secrets].some((part) => part.length > 0)

function FirstSession({ outline, onChange }: PartProps) {
  const { front } = useWorld()
  const { session } = outline
  const toast = useToast()
  const edit = (patch: Partial<typeof session>) => onChange({ session: { ...session, ...patch } })
  const [list, expectOne] = useFocusAdded<HTMLUListElement>(session.scenes.length)
  const addScene = () => {
    expectOne()
    edit({ scenes: [...session.scenes, blankScene(front)] })
  }
  const removeScene = (index: number) => {
    edit({ scenes: removeAt(session.scenes, index) })
    toast('Scene removed', { undo: () => onChange({ session }) })
  }
  return (
    <section className="mt-12">
      <SectionTitle icon="calendar">The first session</SectionTitle>
      <div className="mt-3 max-w-[1000px] rounded-panel bg-panel p-5 sm:p-6">
        <EditableText singleLine label="Title of the session" value={session.title} onChange={(title) => edit({ title })} className="font-display text-[clamp(26px,2.6vw,38px)]" />
        <EditableText
          label="How the session opens"
          placeholder="The first words you read when everyone is sitting down"
          value={session.opening}
          onChange={(opening) => edit({ opening })}
          className="mt-2 text-read"
        />
      </div>
      <ul ref={list} className="mt-2.5 grid items-start gap-2.5 lg:grid-cols-2">
        {session.scenes.map((scene, index) => {
          const change = (patch: Partial<typeof scene>) => edit({ scenes: replaceAt(session.scenes, index, { ...scene, ...patch }) })
          return (
            <li key={index} data-entry className="relative overflow-hidden rounded-panel bg-panel">
              <div className="relative h-36 overflow-hidden">
                <SceneArt size="medium" mood={scene.mood} atmosphere={scene.atmosphere} seed={scene.name} />
                {scene.fight && <FightReady className="absolute top-2.5 left-2.5" />}
                <IconButton icon="remove" label={`Remove ${scene.name || 'this scene'}`} className="absolute top-2 right-2 bg-sheet! text-ink!" onClick={() => removeScene(index)} />
              </div>
              <div className="grid gap-1 p-5">
                <EditableText singleLine label="Name of the scene" value={scene.name} onChange={(name) => change({ name })} className="font-display text-title" />
                <EditableText singleLine label="Where it is" value={scene.place} onChange={(place) => change({ place })} className="text-mute" />
                <SceneFacts scene={scene} className="mt-1.5" />
              </div>
              <Disclosure title="Read aloud" className="bg-transparent">
                <EntryList items={scene.readAloud} onChange={(readAloud) => change({ readAloud })} blank="" entryName="Paragraph" addLabel="Add a paragraph">
                  {(paragraph, editParagraph) => <EditableText label="Paragraph" value={paragraph} onChange={editParagraph} className="text-lg" />}
                </EntryList>
              </Disclosure>
              {hasDetails(scene) && (
                <Disclosure title="Everything else in it" className="bg-transparent">
                  <SceneDetails scene={scene} people={outline.people} secrets={outline.secrets} onChange={change} />
                </Disclosure>
              )}
            </li>
          )
        })}
      </ul>
      <Button icon="add" className="mt-3" onClick={addScene}>
        Add a scene
      </Button>
    </section>
  )
}

function Keep({ plan, language, outline, onChange, onDone }: Omit<Parameters<typeof Review>[0], 'picker'>) {
  const createCampaign = useCreateCampaign()
  const createSession = useCreateSession()
  const navigate = useNavigate()
  const { game, campaignId } = plan
  const keeping = createCampaign.isPending || createSession.isPending
  const error = createSession.error ?? createCampaign.error

  const keep = async () => {
    if (!game) return
    const world = campaignId ?? (await createCampaign.mutateAsync(campaignOf(game, language, outline))).campaign.id
    onChange({ campaignId: world })
    const { id } = await createSession.mutateAsync({ campaignId: world, session: sessionOf(outline) })
    onDone()
    await navigate(`/sessions/${id}`)
  }
  const tryToKeep = () => {
    createCampaign.reset()
    createSession.reset()
    keep().catch((reason: unknown) => {
      if (hasStatus(reason, 404)) onChange({ campaignId: null })
    })
  }

  return (
    <KeepBar>
      {error && !keeping && (
        <ErrorNote
          error={error}
          title={campaignId ? 'People and secrets are kept, the first session is not yet' : 'Your story is not kept yet'}
          className="p-0!"
        />
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button look="go" className="min-h-13 px-7 text-lg" onClick={tryToKeep} disabled={keeping}>
          {keeping ? 'Keeping it' : error ? 'Try again' : 'Keep this story'}
        </Button>
        <p className="text-mute max-sm:hidden">You can change everything later, too.</p>
      </div>
    </KeepBar>
  )
}
