import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import type { Campaign, World } from '@/api/contract'
import { keys } from '@/api/keys'
import { useCampaignEditor } from './editors'
import { SavingProvider } from './Savers'

const STORY: Campaign = {
  id: 'story', game: 'shadowrun-6e', title: 'Wet Neon', premise: '', tone: '', language: 'en', players: ['Ana'], version: 1,
  party: [{ id: 'ana', name: 'Ana', portraitId: null }],
}

const edit = (story: Campaign) => {
  const client = new QueryClient()
  client.setQueryData<World>(keys.world(story.id), { campaign: story, people: [], secrets: [], facts: [] })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}><SavingProvider>{children}</SavingProvider></QueryClientProvider>
  const { result } = renderHook(() => useCampaignEditor(story), { wrapper })
  const known = () => client.getQueryData<World>(keys.world(story.id))?.campaign
  const bring = (portraitId: string) => client.setQueryData<World>(keys.world(story.id), (world) => world && ({
    ...world, campaign: { ...world.campaign, party: world.campaign.party?.map((player) => ({ ...player, portraitId })) },
  }))
  return { editor: () => result.current, known, bring }
}

const answering = (answer: (sent: Campaign) => Campaign) => {
  const sent: Campaign[] = []
  vi.stubGlobal('fetch', vi.fn((_: unknown, init?: RequestInit) => {
    const campaign = JSON.parse(String(init?.body)) as Campaign
    sent.push(campaign)
    return Promise.resolve(Response.json(answer(campaign)))
  }))
  return sent
}

afterEach(() => vi.unstubAllGlobals())

it('keeps a portrait that arrived while the name was being saved', async () => {
  const { editor, known, bring } = edit(STORY)
  const sent = answering((campaign) => {
    bring('new-face')
    return { ...campaign, version: 2, party: [{ id: 'ana', name: 'Anna', portraitId: null }] }
  })

  await act(async () => {
    editor().change({ party: [{ id: 'ana', name: 'Anna' }] })
    await editor().flush()
  })

  expect(sent[0]?.party).toEqual([{ id: 'ana', name: 'Anna' }])
  expect(sent[0]?.players).toEqual(['Anna'])
  expect(known()).toMatchObject({ version: 2, party: [{ id: 'ana', name: 'Anna', portraitId: 'new-face' }] })
})

it('writes names alone for a server that knows no more', async () => {
  const { party: _, ...older } = STORY
  const { editor, known } = edit(older)
  const sent = answering((campaign) => ({ ...campaign, version: 2 }))

  await act(async () => {
    editor().change({ players: ['Anna'] })
    await editor().flush()
  })

  expect(sent[0]).not.toHaveProperty('party')
  expect(known()).toEqual({ ...older, players: ['Anna'], version: 2 })
})
