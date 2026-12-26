import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode, useState } from 'react'
import { createQueryClient } from '@/api/queryClient'
import type { Fight, Game, PersonDraft, SceneDraft } from '@/api/contract'
import { games } from '@/test/data/games'
import { harmonFiles } from '@/test/data/shadowrun'
import { miraVoss, waitingScene } from '@/test/data/suggestions'
import { createFakeServer } from '@/test/server'
import { PersonPreview } from './PersonPreview'
import { ScenePreview } from './ScenePreview'

const game = games[0] as Game
const slipway = waitingScene().scenes[0] as SceneDraft
const people = [...harmonFiles.people, miraVoss]
const secrets = [...harmonFiles.secrets, { id: 'boat', text: 'The boat is already sold' }]

beforeEach(() => void vi.stubGlobal('fetch', createFakeServer().fetch))
afterEach(() => void vi.unstubAllGlobals())

const show = (content: ReactNode) => render(<QueryClientProvider client={createQueryClient()}>{content}</QueryClientProvider>)

test('a scene shows its moments and the whole fight', () => {
  const { container } = show(<ScenePreview scene={slipway} people={people} secrets={secrets} />)
  expect(container).toHaveTextContent('The phone rings.')
  expect(container).toHaveTextContent('With Tolliver Okafor and Mira Voss')
  expect(screen.getByText('The boat is already sold')).toBeVisible()
  expect(screen.getByText('It turns at four. After that the slipway is under water.')).toBeVisible()

  const fight = within(screen.getByRole('region', { name: 'The fight: Loading floor' }))
  expect(fight.getByRole('group', { name: 'Map: Loading floor' })).toBeVisible()
  expect(fight.getByText('Meridian guard: Crossword, Sarge, New boy')).toBeVisible()
  for (const part of [/crossword hits the floor/, /runs for the alarm/, /alarm brings Tolliver/, /And then it's quiet/, /by the way\. Seven letters/, /steel doors come down/]) {
    expect(container).toHaveTextContent(part)
  }
  expect(screen.getByText('The guards give up')).toBeVisible()
})

test('a fight lists what its map can only hint at', () => {
  const { fight } = slipway
  if (!fight) throw new Error('Nobody fights')
  const thing = { x: 2, y: 2, w: 2, h: 2, state: null, note: '', variant: null }
  const room = { x: 1, y: 1, w: 4, h: 4, ground: 'WOOD' as const, unexplored: false, raised: false }
  const hinting: Fight = {
    ...fight,
    endings: [{ when: 'Nobody moves', text: '' }],
    foes: [{ personId: 'guard', name: 'Sarge', x: 7, y: 7 }, { personId: 'tolliver', name: 'Tolliver Okafor', x: 8, y: 7 }, { personId: 'removed', name: 'Whoever', x: 9, y: 7 }],
    map: {
      ...fight.map,
      pieces: [
        { ...thing, kind: 'COVER', thing: 'CRATE', note: 'Full of flares' },
        { ...thing, kind: 'VEHICLE', thing: 'VAN', state: 'ABSENT' },
        { ...thing, kind: 'DOOR', thing: null, state: 'LOCKED', note: 'Sarge has the key' },
        { ...thing, kind: 'COVER', thing: 'SOFA' },
      ],
      rooms: [{ ...room, name: 'The office', unexplored: true, raised: true }, { ...room, name: 'The stairs' }, { ...room, name: '' }],
    },
  }
  show(<ScenePreview scene={{ ...slipway, fight: hinting }} people={people} secrets={secrets} />)
  const items = within(screen.getByRole('region', { name: /^The fight/ })).getAllByRole('listitem').map(({ textContent }) => textContent)
  expect(items).toEqual([
    'Meridian guard: Sarge', 'Tolliver Okafor', 'Whoever',
    'The office, dark until a player walks in, higher than the rest', 'The stairs',
    'Crates: Full of flares', 'Van, not here yet', 'Door, locked: Sarge has the key',
  ])
  expect(screen.getByText('Nobody moves')).toBeVisible()
})

test('a person shows voice, answers, sheet, skills, attacks and gear', async () => {
  const { container } = show(<PersonPreview person={{ ...miraVoss, group: true }} game={game} />)
  for (const text of [miraVoss.look, miraVoss.voice, miraVoss.wants, miraVoss.fears, miraVoss.never, miraVoss.gear, 'There are several of them']) {
    expect(screen.getByText(text)).toBeVisible()
  }
  for (const text of ['The boat', 'never once been caught', 'Pats the hull', 'They threaten her', 'Then swim.', 'Piloting', '6, boats 8', 'Flare pistol', '3P, sets things on fire', 'Reaction', 'Human']) {
    expect(container).toHaveTextContent(text)
  }
  expect(await screen.findByText('Initiative')).toBeVisible()
})

test('nothing can be edited without onChange', () => {
  show(<><ScenePreview scene={slipway} people={people} secrets={secrets} /><PersonPreview person={miraVoss} game={game} /></>)
  expect(screen.queryAllByRole('textbox')).toEqual([])
})

test('names, places, roles and everything that is read aloud can be edited, and nothing else', async () => {
  let scene = slipway
  let person: PersonDraft = miraVoss
  const Editing = () => {
    const [values, setValues] = useState({ scene, person })
    ;({ scene, person } = values)
    return <>
      <ScenePreview scene={values.scene} people={people} secrets={secrets} onChange={(next) => setValues((all) => ({ ...all, scene: next }))} />
      <PersonPreview person={values.person} game={game} onChange={(next) => setValues((all) => ({ ...all, person: next }))} />
    </>
  }
  show(<Editing />)
  expect(screen.getAllByRole('textbox')).toHaveLength(2 + 3 + 2 + slipway.moments.length + 2 + 3 + 3 + 2)
  for (const label of ['Name of the scene', 'Where it is', /^Paragraph 2/, /The calendar$/, 'Name', 'Role', 'The first thing they say',
    /^Moment 1/, 'Read to begin', 'Something changes', 'The guards give up', 'Their exact words: The boat', 'Their exact words: They threaten her']) {
    await userEvent.type(screen.getByLabelText(label), '!')
  }
  expect(scene).toEqual({
    ...slipway,
    name: `${slipway.name}!`,
    place: `${slipway.place}!`,
    readAloud: slipway.readAloud.map((text, index) => (index === 1 ? `${text}!` : text)),
    lookCloser: slipway.lookCloser.map((detail, index) => (index === 1 ? { ...detail, text: `${detail.text}!` } : detail)),
    moments: slipway.moments.map((text, index) => (index === 0 ? `${text}!` : text)),
    fight: slipway.fight && {
      ...slipway.fight,
      begin: `${slipway.fight.begin}!`,
      twist: `${slipway.fight.twist}!`,
      endings: slipway.fight.endings.map((ending, index) => (index === 1 ? { ...ending, text: `${ending.text}!` } : ending)),
    },
  })
  expect(person).toEqual({
    ...miraVoss, name: 'Mira Voss!', role: 'Smuggler!', hello: `${miraVoss.hello}!`,
    ask: [{ ...miraVoss.ask[0], say: `${miraVoss.ask[0]?.say}!` }],
    push: [{ ...miraVoss.push[0], say: 'Then swim.!' }],
  })
  await userEvent.clear(screen.getByLabelText('Read to begin'))
  expect(screen.getByLabelText('Read to begin')).toBeVisible()
})

test('text with HTML is shown as text', () => {
  const html = '<img src=x onerror="alert(1)"><b>bold</b>'
  const { container } = show(<>
    <ScenePreview scene={{ ...slipway, name: html, readAloud: [html], moments: [html], notes: [{ what: html, text: html }] }} people={people} secrets={secrets} />
    <PersonPreview person={{ ...miraVoss, name: html, hello: html, gear: html }} game={game} />
  </>)
  expect(container.querySelectorAll('img[src="x"], b')).toHaveLength(0)
  expect(container.textContent?.split(html)).toHaveLength(9)
})
