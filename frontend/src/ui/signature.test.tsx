import { render, screen, waitFor } from '@testing-library/react'
import type { Face, VeilProps } from '@/faces'
import { Part, WithSignature } from './signature'

const wearing = vi.hoisted(() => ({ face: {} as Partial<Face> }))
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
