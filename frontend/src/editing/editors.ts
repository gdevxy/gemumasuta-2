import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import type { Campaign, Id, Person, Player, Scene, Secret, Session, SessionHead } from '@/api/contract'
import { keys } from '@/api/keys'
import { patchScene, patchSession, readSession, writeScene, writeSessionHead } from '@/api/script'
import { patchWorld, readWorld, replaceById, type WrittenCampaign, writeCampaign, writePerson, writeSecret } from '@/api/world'
import { type Editor, useEditor } from './Savers'

const KEEPALIVE = { keepalive: true }

function found<T extends { id: Id }>(items: T[], id: Id, name: string): T {
  const item = items.find((candidate) => candidate.id === id)
  if (!item) throw new Error(`${name} was removed`)
  return item
}

export function useSceneEditor(sessionId: Id, scene: Scene): Editor<Scene> {
  const client = useQueryClient()
  return useEditor(`scene-${scene.id}`, scene, {
    name: scene.name || 'The scene',
    save: (value) => writeScene(sessionId, value, KEEPALIVE),
    load: async () => found((await readSession(sessionId)).scenes, scene.id, 'The scene'),
    onSaved: (saved) => patchScene(client, sessionId, saved),
  })
}

export function usePersonEditor(campaignId: Id, person: Person): Editor<Person> {
  const client = useQueryClient()
  return useEditor(`person-${person.id}`, person, {
    name: person.name || 'This person',
    save: (value) => writePerson(campaignId, value, KEEPALIVE),
    load: async () => found((await readWorld(campaignId)).people, person.id, 'This person'),
    onSaved: (saved) => patchWorld(client, campaignId, (world) => ({ ...world, people: replaceById(world.people, saved) })),
  })
}

export function useSecretEditor(campaignId: Id, secret: Secret): Editor<Secret> {
  const client = useQueryClient()
  return useEditor(`secret-${secret.id}`, secret, {
    name: 'The secret',
    save: (value) => writeSecret(campaignId, value, KEEPALIVE),
    load: async () => found((await readWorld(campaignId)).secrets, secret.id, 'The secret'),
    onSaved: (saved) => patchWorld(client, campaignId, (world) => ({ ...world, secrets: replaceById(world.secrets, saved) })),
  })
}

const inWords = ({ party, ...campaign }: Campaign): WrittenCampaign =>
  party ? { ...campaign, party: party.map(({ id, name }) => ({ id, name })) } : campaign

/** An answer can be older than a portrait that was brought meanwhile, so the known portraits count. */
const withPortraits = ({ party, ...campaign }: WrittenCampaign, known: Player[] = []): Campaign => {
  const portraits = new Map(known.map(({ id, portraitId }) => [id, portraitId]))
  return party ? { ...campaign, party: party.map((player) => ({ ...player, portraitId: portraits.get(player.id) ?? null })) } : campaign
}

/** Words only. The portraits of the players are in the story, and saved through their own address. */
export function useCampaignEditor(campaign: Campaign): Editor<WrittenCampaign> {
  const client = useQueryClient()
  return useEditor(`campaign-${campaign.id}`, inWords(campaign), {
    name: 'The story',
    save: async (value) => inWords(await writeCampaign(value, KEEPALIVE)),
    load: async () => inWords((await readWorld(campaign.id)).campaign),
    onSaved: (saved) => {
      patchWorld(client, campaign.id, (world) => ({ ...world, campaign: withPortraits(saved, world.campaign.party) }))
      void client.invalidateQueries({ queryKey: keys.campaigns })
    },
  })
}

const toHead = ({ title, recap, opening, timeline, scenes, version }: Session): SessionHead => ({
  title,
  recap,
  opening,
  timeline,
  sceneOrder: scenes.map(({ id }) => id),
  version,
})

/** Scenes can come and go while the head is edited, so the order is completed just before it is sent. */
function withEveryScene(client: QueryClient, sessionId: Id, head: SessionHead): SessionHead {
  const current = client.getQueryData<Session>(keys.session(sessionId))?.scenes.map(({ id }) => id)
  if (!current) return head
  const known = head.sceneOrder.filter((id) => current.includes(id))
  return { ...head, sceneOrder: [...known, ...current.filter((id) => !known.includes(id))] }
}

const newerScenes = (saved: Session, cached: Session): Session => ({
  ...saved,
  scenes: saved.scenes.map((scene) => {
    const known = cached.scenes.find(({ id }) => id === scene.id)
    return known && known.version > scene.version ? known : scene
  }),
})

/** Title, recap, opening, timeline and scene order. */
export function useSessionEditor(session: Session): Editor<SessionHead> {
  const client = useQueryClient()
  return useEditor(`session-${session.id}`, toHead(session), {
    name: session.title || 'The session',
    save: async (value) => {
      const saved = await writeSessionHead(session.id, withEveryScene(client, session.id, value), KEEPALIVE)
      patchSession(client, session.id, (cached) => newerScenes(saved, cached))
      return toHead(saved)
    },
    load: async () => toHead(await readSession(session.id)),
    onSaved: () => void client.invalidateQueries({ queryKey: keys.sessions(session.campaignId) }),
  })
}
