import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { BattleMap } from '@/api/contract'
import { piece } from '@/test/data/piece'
import { BattleMapView } from './BattleMapView'
import type { Spot } from './geometry'
import type { MapToken } from './tokens'

const map: BattleMap = {
  width: 8, height: 6, ground: 'WOOD',
  pieces: [
    piece('WALL', 0, 0, 8, 1), piece('DOOR', 3, 0, 1, 1), piece('COVER', 2, 2, 1, 1),
    piece('VEHICLE', 4, 3, 3, 2), piece('WATER', 0, 5, 8, 1), piece('LIGHT', 1, 1, 1, 1),
  ],
  rooms: [], pictureId: null,
}
const maren: MapToken = { id: 'm', name: 'Maren Dace', x: 1, y: 3, player: false, portraitId: null, condition: 'HURT', hidden: true }

const Board = ({ onMove }: { onMove: (id: string, to: Spot) => void }) => {
  const [selected, setSelected] = useState<string | null>(null)
  return <BattleMapView map={map} label="The coast road" tokens={[maren]} turnOf="m" selectedId={selected} onSelect={setSelected} onMove={onMove} />
}

it('says who a token is and what the table cannot see', () => {
  render(<Board onMove={vi.fn()} />)
  expect(screen.getByRole('button', { name: 'Maren Dace, opponent, hurt, hidden from the table, their turn, column 2, row 4' })).toBeVisible()
})

it('moves with the arrow keys and puts down with Enter', async () => {
  const onMove = vi.fn()
  render(<Board onMove={onMove} />)
  await userEvent.tab()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
  expect(screen.getByRole('status')).toHaveTextContent('Maren Dace: 3 metres')
  expect(onMove).not.toHaveBeenCalled()
  await userEvent.keyboard('{Enter}')
  expect(onMove).toHaveBeenCalledExactlyOnceWith('m', { x: 4, y: 3 })
})

it('goes back with Escape', async () => {
  const onMove = vi.fn()
  render(<Board onMove={onMove} />)
  await userEvent.tab()
  await userEvent.keyboard('{ArrowUp}{Escape}{Enter}')
  expect(onMove).not.toHaveBeenCalled()
})

it('is only a picture when nothing can be chosen', () => {
  render(<BattleMapView map={map} label="The coast road" tokens={[maren]} />)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'The coast road' })).toBeVisible()
})

it('reaches the place with one Tab, then the arrow keys', async () => {
  const onSelectPlace = vi.fn()
  const hall = { name: 'Hall', x: 1, y: 1, w: 3, h: 3, ground: 'WOOD' as const, unexplored: false, raised: false }
  render(<BattleMapView map={{ ...map, rooms: [hall] }} label="The coast road" tokens={[maren]} onSelect={vi.fn()} onSelectPlace={onSelectPlace} />)
  await userEvent.tab()
  expect(screen.getByRole('button', { name: 'Hall, seen by the players' })).toHaveFocus()
  await userEvent.keyboard('{ArrowRight}{Enter}')
  expect(onSelectPlace).toHaveBeenCalledExactlyOnceWith({ type: 'piece', index: 1 })
  await userEvent.tab()
  expect(screen.getByRole('button', { name: /^Maren Dace/ })).toHaveFocus()
})
