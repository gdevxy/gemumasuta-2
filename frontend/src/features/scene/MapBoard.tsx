import { type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from 'react'
import type { Fight, PieceKind } from '@/api/contract'
import { initials, MapArt, MapPiece } from '@/ui'
import { addPiece, between, type Cell, growBy, insideMap, type Item, moveBy, PIECE_NAMES } from './map'

export type Tool = 'MOVE' | PieceKind

type Drag = { from: Cell; to: Cell } & ({ mode: 'draw'; kind: PieceKind } | { mode: 'move' | 'grow'; item: Item })

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

const isSame = (one: Item | null, other: Item) => one?.type === other.type && one.index === other.index

function applyDrag(fight: Fight, drag: Drag): Fight {
  const { from, to } = drag
  if (drag.mode === 'draw') return addPiece(fight, { kind: drag.kind, ...between(from, to) })
  if (drag.mode === 'grow') return growBy(fight, drag.item.index, to.x - from.x, to.y - from.y)
  return moveBy(fight, drag.item, to.x - from.x, to.y - from.y)
}

export function MapBoard({
  fight: stored,
  players,
  tool,
  selected,
  onSelect,
  onDraw,
  onChange,
  onRemove,
}: {
  fight: Fight
  players: string[]
  tool: Tool
  selected: Item | null
  onSelect: (item: Item | null) => void
  onDraw: (fight: Fight) => void
  onChange: (fight: Fight) => void
  onRemove: (item: Item) => void
}) {
  const board = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const fight = drag ? applyDrag(stored, drag) : stored
  const { map, foes, playerSpots } = fight

  const cellAt = (event: PointerEvent): Cell => {
    const matrix = board.current?.getScreenCTM()
    if (!matrix) return { x: 0, y: 0 }
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    return insideMap(map, { x: Math.floor(x), y: Math.floor(y) })
  }

  const start = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    const cell = cellAt(event)
    const target = event.target as Element
    const grown = target.closest('[data-grow]') && selected
    const held = target.closest<SVGElement>('[data-item]')?.dataset.item?.split(':')
    event.currentTarget.setPointerCapture(event.pointerId)
    if (grown) return setDrag({ mode: 'grow', item: grown, from: cell, to: cell })
    if (tool !== 'MOVE') return setDrag({ mode: 'draw', kind: tool, from: cell, to: cell })
    if (!held) return onSelect(null)
    const item = { type: held[0], index: Number(held[1]) } as Item
    onSelect(item)
    setDrag({ mode: 'move', item, from: cell, to: cell })
  }
  const go = (event: PointerEvent) => {
    if (!drag) return
    const to = cellAt(event)
    if (to.x !== drag.to.x || to.y !== drag.to.y) setDrag({ ...drag, to })
  }
  const drop = (event: PointerEvent) => {
    if (!drag) return
    const to = cellAt(event)
    const dropped = applyDrag(stored, { ...drag, to })
    setDrag(null)
    if (drag.mode === 'draw') return onDraw(dropped)
    if (drag.from.x !== to.x || drag.from.y !== to.y) onChange(dropped)
  }

  const onKey = (item: Item) => (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key]
    if (arrow) {
      event.preventDefault()
      const [x, y] = arrow
      onChange(event.shiftKey && item.type === 'piece' ? growBy(stored, item.index, x, y) : moveBy(stored, item, x, y))
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      onRemove(item)
    }
  }

  const itemProps = (item: Item, name: string, { x, y }: Cell) => ({
    'data-item': `${item.type}:${item.index}`,
    role: 'button',
    tabIndex: 0,
    'aria-label': `${name}, column ${x + 1}, row ${y + 1}. Arrow keys move it`,
    'aria-pressed': isSame(selected, item),
    onFocus: () => tool === 'MOVE' && onSelect(item),
    onKeyDown: onKey(item),
    className: 'cursor-grab outline-none active:cursor-grabbing',
  })

  const selectedPiece = selected?.type === 'piece' ? map.pieces[selected.index] : undefined
  const selectedCell = selected?.type === 'foe' ? foes[selected.index] : selected?.type === 'spot' ? playerSpots[selected.index] : undefined

  return (
    <svg
      ref={board}
      role="group"
      aria-label={`Map, ${map.width} by ${map.height} metres`}
      viewBox={`0 0 ${map.width} ${map.height}`}
      onPointerDown={start}
      onPointerMove={go}
      onPointerUp={drop}
      onPointerCancel={() => setDrag(null)}
      className={`mx-auto block max-h-[76vh] w-full touch-none select-none ${tool === 'MOVE' ? '' : 'cursor-crosshair [&_*]:cursor-crosshair!'}`}
    >
      <MapArt map={map} withPieces={false} />
      {map.pieces.map((piece, index) => (
        <g key={index}>
          <g pointerEvents="none">
            <MapPiece piece={piece} />
          </g>
          <g {...itemProps({ type: 'piece', index }, `${PIECE_NAMES[piece.kind]}, ${piece.w} by ${piece.h}`, piece)}>
            <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} fill="transparent" />
          </g>
        </g>
      ))}
      {playerSpots.map((spot, index) => (
        <g key={index} {...itemProps({ type: 'spot', index }, players[index] ?? `Player ${index + 1}`, spot)}>
          <Token cell={spot} name={players[index] ?? `Player ${index + 1}`} fill="var(--player)" text="var(--on-player)" />
        </g>
      ))}
      {foes.map((foe, index) => (
        <g key={index} {...itemProps({ type: 'foe', index }, foe.name, foe)}>
          <Token cell={foe} name={foe.name} fill="var(--foe)" text="var(--on-foe)" />
        </g>
      ))}
      {selectedPiece && (
        <Outline {...selectedPiece}>
          <g data-grow className="cursor-nwse-resize">
            <circle cx={selectedPiece.x + selectedPiece.w} cy={selectedPiece.y + selectedPiece.h} r={0.75} fill="transparent" />
            <circle cx={selectedPiece.x + selectedPiece.w} cy={selectedPiece.y + selectedPiece.h} r={0.26} fill="var(--focus)" stroke="var(--sheet)" strokeWidth={0.07} />
          </g>
        </Outline>
      )}
      {selectedCell && <circle cx={selectedCell.x + 0.5} cy={selectedCell.y + 0.5} r={0.62} fill="none" stroke="var(--focus)" strokeWidth={0.1} pointerEvents="none" />}
    </svg>
  )
}

function Outline({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="var(--focus)" strokeWidth={0.1} pointerEvents="none" />
      {children}
    </g>
  )
}

function Token({ cell, name, fill, text }: { cell: Cell; name: string; fill: string; text: string }) {
  return (
    <g>
      <circle cx={cell.x + 0.55} cy={cell.y + 0.6} r={0.46} fill="#000" opacity={0.35} />
      <circle cx={cell.x + 0.5} cy={cell.y + 0.5} r={0.46} fill={fill} />
      <text x={cell.x + 0.5} y={cell.y + 0.66} textAnchor="middle" fontSize={0.46} fill={text} className="font-display">
        {initials(name)}
      </text>
      <text
        x={cell.x + 0.5}
        y={cell.y + 1.28}
        textAnchor="middle"
        fontSize={0.34}
        fill="var(--ink)"
        stroke="var(--sheet)"
        strokeWidth={0.1}
        paintOrder="stroke"
        className="font-display"
      >
        {name}
      </text>
    </g>
  )
}
