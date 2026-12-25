import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { BattleMap } from '@/api/contract'
import { BattleMapView } from './BattleMapView'
import type { Spot } from './geometry'
import type { MapToken } from './tokens'

const map: BattleMap = {
  width: 8, height: 6, ground: 'WOOD',
  pieces: [
    { kind: 'WALL', x: 0, y: 0, w: 8, h: 1 }, { kind: 'DOOR', x: 3, y: 0, w: 1, h: 1 }, { kind: 'COVER', x: 2, y: 2, w: 1, h: 1 },
    { kind: 'VEHICLE', x: 4, y: 3, w: 3, h: 2 }, { kind: 'WATER', x: 0, y: 5, w: 8, h: 1 }, { kind: 'LIGHT', x: 1, y: 1, w: 1, h: 1 },
  ],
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
