import { render, screen, waitFor } from '@testing-library/react'
import type { DamageBoxesProps, Face, VeilProps } from '@/faces'
import { Part, WithSignature } from './signature'

type WornFace = Face & { key: string }
const wearing = vi.hoisted(() => ({ face: {} as Partial<WornFace> }))
vi.mock('./GameFace', () => ({ useFace: () => wearing.face }))

const Usual = ({ tone }: VeilProps) => <p>Usual, {tone}</p>
const Own = ({ tone }: VeilProps) => <p>Own, {tone}</p>
const Broken = () => {
  throw new Error('No light')
}

const show = (signature: Face['signature']) => {
  wearing.face = { signature }
  return render(<WithSignature><Part name="Veil" usual={Usual} with={{ tone: 'quiet', brought: false }} /></WithSignature>)
}

it('shows the usual part of a face that has no other', () => {
  show(undefined)
  expect(screen.getByText('Usual, quiet')).toBeVisible()
})

it('shows the usual part until its own is here, and from then on at once', async () => {
  const loading = vi.fn(() => Promise.resolve({ signature: { Veil: Own } }))
  const { unmount } = show(loading)
  expect(screen.getByText('Usual, quiet')).toBeVisible()
  expect(await screen.findByText('Own, quiet')).toBeVisible()
  unmount()
  show(loading)
  expect(screen.getByText('Own, quiet')).toBeVisible()
  expect(loading).toHaveBeenCalledOnce()
})

it('keeps the usual part where the face has no opinion', async () => {
  const loading = vi.fn(() => Promise.resolve({ signature: {} }))
  show(loading)
  await waitFor(() => expect(loading).toHaveBeenCalled())
  expect(screen.getByText('Usual, quiet')).toBeVisible()
})

it('keeps the usual part when its own never arrives, and asks again with the next story', async () => {
  const loading = vi.fn(() => Promise.reject(new Error('Gone')))
  const { unmount } = show(loading)
  await waitFor(() => expect(loading).toHaveBeenCalledOnce())
  await Promise.resolve()
  expect(screen.getByText('Usual, quiet')).toBeVisible()
  unmount()
  show(loading)
  await waitFor(() => expect(loading).toHaveBeenCalledTimes(2))
})

it('goes back to the usual part when its own breaks', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const loading = vi.fn(() => Promise.resolve({ signature: { Veil: Broken } }))
  show(loading)
  await waitFor(() => expect(quiet).toHaveBeenCalled())
  expect(screen.getByText('Usual, quiet')).toBeVisible()
  quiet.mockRestore()
})

it('shows the parts of a face although those of another one broke before', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const story = () => <WithSignature><Part name="Veil" usual={Usual} with={{ tone: 'quiet', brought: false }} /></WithSignature>
  const whole: Partial<WornFace> = { key: 'whole', signature: () => Promise.resolve({ signature: { Veil: Own } }) }
  const broken: Partial<WornFace> = { key: 'broken', signature: () => Promise.resolve({ signature: { Veil: Broken } }) }
  wearing.face = whole
  const { rerender } = render(story())
  await screen.findByText('Own, quiet')
  wearing.face = broken
  rerender(story())
  await waitFor(() => expect(quiet).toHaveBeenCalled())
  expect(screen.getByText('Usual, quiet')).toBeVisible()
  wearing.face = whole
  rerender(story())
  expect(screen.getByText('Own, quiet')).toBeVisible()
  quiet.mockRestore()
})

describe('somebody who stands on a box', () => {
  const UsualBoxes = ({ boxes }: DamageBoxesProps) => boxes.map(({ label }) => <button key={label} type="button">{label}</button>)
  const OwnBoxes = ({ boxes }: DamageBoxesProps) => <div>{boxes.map(({ label }) => <button key={label} type="button" aria-label={label}>Own</button>)}</div>
  const track = (...names: string[]) => (
    <div key={names.join()}><Part name="DamageBoxes" usual={UsualBoxes} with={{ boxes: names.map((name) => ({ mark: 'EMPTY', name, label: name })), legend: [], onPress: () => undefined }} /></div>
  )

  it('stays there when the boxes of the game arrive', async () => {
    let arrive = () => {}
    wearing.face = { key: 'late', signature: () => new Promise((resolve) => { arrive = () => resolve({ signature: { DamageBoxes: OwnBoxes } }) }) }
    render(<WithSignature><button type="button">Before</button>{track('Dusty', 'Dented')}{track('Torn', 'Gone')}</WithSignature>)
    screen.getByRole('button', { name: 'Torn' }).focus()
    arrive()
    await waitFor(() => expect(screen.getAllByText('Own')).toHaveLength(4))
    expect(screen.getByRole('button', { name: 'Torn' })).toHaveFocus()
  })

  it('is left alone when they stand elsewhere', async () => {
    wearing.face = { key: 'elsewhere', signature: () => Promise.resolve({ signature: { DamageBoxes: OwnBoxes } }) }
    render(<WithSignature><button type="button">Before</button>{track('Dusty', 'Dented')}</WithSignature>)
    screen.getByRole('button', { name: 'Before' }).focus()
    await waitFor(() => expect(screen.getAllByText('Own')).toHaveLength(2))
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus()
  })
})
