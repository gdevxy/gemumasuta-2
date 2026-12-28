import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { createQueryClient } from '@/api/queryClient'
import type { Game } from '@/api/contract'
import { Providers } from '@/app/Providers'
import { games } from '@/test/data/games'
import { harmonFiles } from '@/test/data/shadowrun'
import { waitingChanges } from '@/test/data/suggestions'
import { createFakeServer } from '@/test/server'
import { compareWords } from './compare'
import { Review } from './Review'

vi.mock('./compare', { spy: true })
beforeEach(() => {
  sessionStorage.clear()
  vi.stubGlobal('fetch', createFakeServer().fetch)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
})
afterEach(() => void vi.unstubAllGlobals())

const show = (suggestion = waitingChanges()) => render(
  <MemoryRouter>
    <Providers client={createQueryClient()}><Review suggestion={suggestion} world={harmonFiles} game={games[0] as Game} /></Providers>
  </MemoryRouter>,
)

test('leaving one change out compares none of the others again', async () => {
  show()
  await screen.findByRole('heading', { name: 'The Wet Match' })
  expect(vi.mocked(compareWords)).toHaveBeenCalled()
  vi.mocked(compareWords).mockClear()

  await userEvent.click(screen.getByRole('button', { name: /^Leave out ?: Wants/ }))

  expect(screen.getByRole('button', { name: 'Keep 10 of 11 changes' })).toBeVisible()
  expect(vi.mocked(compareWords)).not.toHaveBeenCalled()
})

test('a paragraph that is gone is not given a number', async () => {
  const review = waitingChanges()
  const change = review.changed.flatMap(({ changes }) => changes).find(({ id }) => id === 'third')
  if (!change) throw new Error('Nothing changes')
  Object.assign(change, { state: 'GONE', row: null })
  show(review)

  expect(await screen.findByRole('heading', { name: 'Read aloud' })).toBeVisible()
  expect(screen.getByText('What this is about is not in your story any more.')).toBeVisible()
})
